import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { audit } from './audit.js';
import { id, paise } from './fields.js';

/**
 * Prices that start later. A background job writes them into the course or bundle when their time
 * comes, so everything else keeps reading one price. Mounted under the admin router.
 */
export const adminPriceChangesRouter = Router();
adminPriceChangesRouter.use(requireCsrf);

const YEAR_MS = 366 * 24 * 60 * 60 * 1000;
const MAX_PLANNED = 20;

const target = z
  .object({ courseId: id.optional(), bundleId: id.optional() })
  .refine((t) => (t.courseId === undefined) !== (t.bundleId === undefined), 'Choose one item');

const moment = z
  .string()
  .datetime({ offset: true })
  .transform((v) => new Date(v))
  .refine((v) => v.getTime() > Date.now(), 'Choose a time in the future')
  .refine((v) => v.getTime() < Date.now() + YEAR_MS, 'Choose a time within a year');

const planSchema = z
  .object({
    pricePaise: paise,
    compareAtPaise: paise.nullable(),
    startsAt: moment,
    /** When today's price comes back. Null keeps the new one. */
    endsAt: moment.nullable(),
  })
  .strict()
  .refine((p) => p.compareAtPaise === null || p.compareAtPaise > p.pricePaise, {
    path: ['compareAtPaise'],
    message: 'The price before discount must be higher than the price',
  })
  .refine((p) => p.endsAt === null || p.endsAt > p.startsAt, {
    path: ['endsAt'],
    message: 'The end must be after the start',
  });

/**
 * Stops an editor that was opened before a price change from quietly putting the old price back.
 * Editors send the price they started with.
 */
export function assertPriceUnchanged(currentPaise: number, expectedPaise: unknown): void {
  const expected = paise.optional().parse(expectedPaise);
  if (expected !== undefined && expected !== currentPaise) {
    throw new AppError(
      409,
      'PRICE_CHANGED',
      'The price has changed since you opened this page. Reload it, then make your changes again.',
    );
  }
}

type Target = z.infer<typeof target>;

async function findItem(tx: Prisma.TransactionClient, { courseId, bundleId }: Target) {
  if (courseId) {
    const course = await tx.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { pricePaise: true, compareAtPaise: true },
    });
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
    return { ...course, entity: { type: 'course', id: courseId } };
  }
  const bundle = await tx.bundle.findUnique({
    where: { id: bundleId! },
    select: { pricePaise: true },
  });
  if (!bundle) throw new AppError(404, 'BUNDLE_NOT_FOUND', 'Bundle not found');
  return { ...bundle, compareAtPaise: null, entity: { type: 'bundle', id: bundleId! } };
}

const listChanges = async (where: Target) =>
  (await prisma.priceChange.findMany({ where, orderBy: { startsAt: 'asc' } })).map((c) => ({
    id: c.id,
    pricePaise: Number(c.pricePaise),
    compareAtPaise: c.compareAtPaise === null ? null : Number(c.compareAtPaise),
    startsAt: c.startsAt,
  }));

adminPriceChangesRouter.get('/price-changes', async (req, res, next) => {
  try {
    const item = target.parse(req.query);
    await findItem(prisma, item);
    res.status(200).json({ changes: await listChanges(item) });
  } catch (err) {
    next(err);
  }
});

adminPriceChangesRouter.post('/price-changes', async (req, res, next) => {
  try {
    const { courseId, bundleId, ...body } = req.body as Record<string, unknown>;
    const item = target.parse({ courseId, bundleId });
    const { startsAt, endsAt, pricePaise, compareAtPaise } = planSchema.parse(body);
    if (item.bundleId && (pricePaise === 0 || compareAtPaise !== null)) {
      throw new AppError(400, 'BUNDLE_NEEDS_PRICE', 'A bundle needs one price above zero');
    }
    await prisma.$transaction(async (tx) => {
      const current = await findItem(tx, item);
      if ((await tx.priceChange.count({ where: item })) + (endsAt ? 2 : 1) > MAX_PLANNED) {
        throw new AppError(409, 'TOO_MANY_PLANNED', 'Delete some planned prices first');
      }
      await tx.priceChange.create({ data: { ...item, pricePaise, compareAtPaise, startsAt } });
      if (endsAt) {
        await tx.priceChange.create({
          data: {
            ...item,
            pricePaise: current.pricePaise,
            compareAtPaise: current.compareAtPaise,
            startsAt: endsAt,
          },
        });
      }
      await audit(tx, req, `${current.entity.type}.price_planned`, current.entity, {
        pricePaise: { from: Number(current.pricePaise), to: pricePaise },
        startsAt: startsAt.toISOString(),
        endsAt: endsAt?.toISOString() ?? null,
      });
    });
    res.status(201).json({ changes: await listChanges(item) });
  } catch (err) {
    next(err);
  }
});

adminPriceChangesRouter.delete('/price-changes/:id', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const where = { id: id.parse(req.params.id) };
      const change = await tx.priceChange.findUnique({ where });
      if (!change) throw new AppError(404, 'PRICE_CHANGE_NOT_FOUND', 'This price is not planned any more');
      await tx.priceChange.delete({ where });
      const type = change.courseId ? 'course' : 'bundle';
      await audit(
        tx,
        req,
        `${type}.price_plan_removed`,
        { type, id: (change.courseId ?? change.bundleId)! },
        { pricePaise: Number(change.pricePaise), startsAt: change.startsAt.toISOString() },
      );
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

/** Background job: puts planned prices into effect, oldest first. */
export async function applyPriceChanges(): Promise<void> {
  for (;;) {
    const applied = await prisma.$transaction(async (tx) => {
      // Without SKIP LOCKED: a later price must never be applied before an earlier one.
      const [due] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "PriceChange" WHERE "startsAt" <= now()
        ORDER BY "startsAt", "createdAt" LIMIT 1 FOR UPDATE`;
      if (!due) return false;
      const change = await tx.priceChange.delete({ where: { id: due.id } });
      const { pricePaise, compareAtPaise } = change;
      const item = change.courseId ? { courseId: change.courseId } : { bundleId: change.bundleId! };
      const before = await findItem(tx, item);
      if (change.courseId) {
        await tx.course.update({
          where: { id: change.courseId },
          data: { pricePaise, compareAtPaise },
        });
      } else {
        await tx.bundle.update({ where: { id: change.bundleId! }, data: { pricePaise } });
      }
      await tx.auditLog.create({
        data: {
          action: `${before.entity.type}.planned_price_started`,
          entityType: before.entity.type,
          entityId: before.entity.id,
          metadata: { pricePaise: { from: Number(before.pricePaise), to: Number(pricePaise) } },
        },
      });
      return true;
    });
    if (!applied) return;
  }
}
