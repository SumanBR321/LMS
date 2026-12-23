import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { slugify, uniqueSlug } from '../../lib/slug.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { audit } from './audit.js';
import { assertPriceUnchanged } from './price-changes.routes.js';
import {
  contains,
  explainDbError,
  id,
  optionalText,
  pageOf,
  paise,
  searchSchema,
  slug,
  statusSchema,
  title,
  titleSchema,
} from './fields.js';

/** Bundle management. Mounted under the admin router, which requires an administrator session. */
export const adminBundlesRouter = Router();
adminBundlesRouter.use(requireCsrf);

const listSchema = searchSchema.extend({ status: statusSchema.shape.status.optional() });

const bundleSchema = z
  .object({
    title,
    slug,
    description: optionalText(2_000),
    pricePaise: paise,
    courseIds: z
      .array(id)
      .max(50)
      .refine((ids) => new Set(ids).size === ids.length, 'Each course can be added once'),
  })
  .strict();

const bundleSelect = {
  id: true,
  title: true,
  slug: true,
  description: true,
  pricePaise: true,
  status: true,
  courses: {
    where: { course: { deletedAt: null } },
    orderBy: { course: { title: 'asc' } },
    select: { course: { select: { id: true, title: true, status: true, pricePaise: true } } },
  },
} satisfies Prisma.BundleSelect;

type BundleRow = Prisma.BundleGetPayload<{ select: typeof bundleSelect }>;

const toAdminBundle = (bundle: BundleRow) => ({
  ...bundle,
  pricePaise: Number(bundle.pricePaise),
  courses: bundle.courses.map(({ course }) => ({
    ...course,
    pricePaise: Number(course.pricePaise),
  })),
});

async function findBundle(tx: Prisma.TransactionClient, rawId: unknown) {
  const bundle = await tx.bundle.findUnique({ where: { id: id.parse(rawId) }, select: bundleSelect });
  if (!bundle) throw new AppError(404, 'BUNDLE_NOT_FOUND', 'Bundle not found');
  return bundle;
}

/** What a bundle needs before it can be sold. Free bundles cannot be: nothing would confirm them. */
function assertSellable(bundle: BundleRow) {
  if (bundle.courses.filter(({ course }) => course.status === 'published').length < 2) {
    throw new AppError(
      409,
      'BUNDLE_NEEDS_COURSES',
      'A published bundle needs at least two published courses.',
    );
  }
  if (bundle.pricePaise <= 0n) {
    throw new AppError(409, 'BUNDLE_NEEDS_PRICE', 'A published bundle needs a price above zero.');
  }
}

adminBundlesRouter.get('/bundles', async (req, res, next) => {
  try {
    const { q, status, ...paging } = listSchema.parse(req.query);
    const where: Prisma.BundleWhereInput = {
      ...(status && { status }),
      ...(q && { title: contains(q) }),
    };
    const [total, bundles] = await Promise.all([
      prisma.bundle.count({ where }),
      prisma.bundle.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: bundleSelect,
      }),
    ]);
    const sold = await prisma.orderItem.groupBy({
      by: ['itemId'],
      where: {
        itemType: 'bundle',
        itemId: { in: bundles.map((b) => b.id) },
        order: { status: 'paid' },
      },
      _count: true,
    });
    res.status(200).json({
      bundles: bundles.map((bundle) => {
        const { courses, ...fields } = toAdminBundle(bundle);
        return {
          id: fields.id,
          title: fields.title,
          status: fields.status,
          pricePaise: fields.pricePaise,
          courseCount: courses.length,
          unpublishedCount: courses.filter((c) => c.status !== 'published').length,
          soldCount: sold.find((s) => s.itemId === bundle.id)?._count ?? 0,
        };
      }),
      total,
      ...paging,
    });
  } catch (err) {
    next(err);
  }
});

/** Starts a draft from its title. Everything else is filled in with the editor. */
adminBundlesRouter.post('/bundles', async (req, res, next) => {
  try {
    const input = titleSchema.parse(req.body);
    const bundle = await prisma.$transaction(async (tx) => {
      const base = slugify(input.title) || 'bundle';
      const similar = await tx.bundle.findMany({
        where: { slug: { startsWith: base } },
        select: { slug: true },
      });
      const created = await tx.bundle.create({
        data: {
          title: input.title,
          slug: uniqueSlug(base, similar.map((b) => b.slug)),
          pricePaise: 0n,
        },
        select: { id: true },
      });
      await audit(tx, req, 'bundle.created', { type: 'bundle', id: created.id }, input);
      return created;
    });
    res.status(201).json({ bundle });
  } catch (err) {
    next(explainDbError(err));
  }
});

adminBundlesRouter.get('/bundles/:id', async (req, res, next) => {
  try {
    res.status(200).json({ bundle: toAdminBundle(await findBundle(prisma, req.params.id)) });
  } catch (err) {
    next(err);
  }
});

adminBundlesRouter.put('/bundles/:id', async (req, res, next) => {
  try {
    const { expectedPricePaise, ...body } = req.body as Record<string, unknown>;
    const { courseIds, ...fields } = bundleSchema.parse(body);
    const bundle = await prisma.$transaction(async (tx) => {
      const bundleId = id.parse(req.params.id);
      await tx.$queryRaw`SELECT "id" FROM "Bundle" WHERE "id" = ${bundleId}::uuid FOR UPDATE`;
      const before = toAdminBundle(await findBundle(tx, bundleId));
      assertPriceUnchanged(before.pricePaise, expectedPricePaise);
      const existing = await tx.course.count({ where: { id: { in: courseIds }, deletedAt: null } });
      if (existing !== courseIds.length) {
        throw new AppError(400, 'INVALID_REFERENCE', 'One of the courses does not exist any more');
      }
      const updated = await tx.bundle.update({
        where: { id: before.id },
        data: {
          ...fields,
          courses: { deleteMany: {}, create: courseIds.map((courseId) => ({ courseId })) },
        },
        select: bundleSelect,
      });
      if (updated.status === 'published') assertSellable(updated);

      const coursesBefore = before.courses.map((c) => c.id);
      const changed: string[] = (Object.keys(fields) as (keyof typeof fields)[]).filter(
        (key) => fields[key] !== before[key],
      );
      if (coursesBefore.slice().sort().join() !== courseIds.slice().sort().join()) {
        changed.push('courses');
      }
      if (changed.length > 0) {
        await audit(tx, req, 'bundle.updated', { type: 'bundle', id: before.id }, {
          changed,
          ...(changed.includes('pricePaise') && {
            pricePaise: { from: before.pricePaise, to: fields.pricePaise },
          }),
          ...(changed.includes('courses') && { courses: { from: coursesBefore, to: courseIds } }),
        });
      }
      return updated;
    });
    res.status(200).json({ bundle: toAdminBundle(bundle) });
  } catch (err) {
    next(explainDbError(err));
  }
});

adminBundlesRouter.put('/bundles/:id/status', async (req, res, next) => {
  try {
    const { status } = statusSchema.parse(req.body);
    const bundle = await prisma.$transaction(async (tx) => {
      const before = await findBundle(tx, req.params.id);
      if (status === before.status) return before;
      if (status === 'published') assertSellable(before);
      const updated = await tx.bundle.update({
        where: { id: before.id },
        data: { status },
        select: bundleSelect,
      });
      await audit(tx, req, `bundle.${status}`, { type: 'bundle', id: before.id }, {
        from: before.status,
        pricePaise: Number(before.pricePaise),
      });
      return updated;
    });
    res.status(200).json({ bundle: toAdminBundle(bundle) });
  } catch (err) {
    next(err);
  }
});

adminBundlesRouter.delete('/bundles/:id', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const bundle = await findBundle(tx, req.params.id);
      // Any order counts, even an unpaid one: its payment may still arrive and needs the courses.
      const ordered = await tx.orderItem.count({ where: { itemType: 'bundle', itemId: bundle.id } });
      if (ordered > 0) {
        throw new AppError(
          409,
          'BUNDLE_HAS_ORDERS',
          'This bundle has been ordered, so it cannot be deleted. Archive it instead.',
        );
      }
      await tx.bundle.delete({ where: { id: bundle.id } });
      await audit(tx, req, 'bundle.deleted', { type: 'bundle', id: bundle.id }, {
        title: bundle.title,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
