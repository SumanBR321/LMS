import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { usedCoupon } from '../commerce/coupon.service.js';
import { audit } from './audit.js';
import { contains, id, pageOf, paise, searchSchema } from './fields.js';
import { loadTitles } from './people.js';

/** Coupon management. Mounted under the admin router, which requires an administrator session. */
export const adminCouponsRouter = Router();
adminCouponsRouter.use(requireCsrf);

const date = z
  .string()
  .datetime({ offset: true })
  .transform((v) => new Date(v))
  .nullable();
const count = z.number().int().min(1).max(1_000_000);

const fields = z
  .object({
    type: z.enum(['percent', 'flat']),
    /** Whole percent, or paise off. */
    value: z.number().int().min(1),
    maxRedemptions: count.nullable(),
    perUserLimit: count,
    validFrom: date,
    validTo: date,
    minAmountPaise: paise.nullable(),
    itemIds: z
      .array(id)
      .max(100)
      .transform((ids) => [...new Set(ids)]),
    active: z.boolean(),
  })
  .strict();

type Fields = z.infer<typeof fields>;

const checkFields = (c: Fields, ctx: z.RefinementCtx) => {
  const problem = (path: keyof Fields, message: string) =>
    ctx.addIssue({ code: 'custom', path: [path], message });
  // Nothing would confirm an order that costs nothing, so 100% is not possible.
  if (c.type === 'percent' && c.value > 99) problem('value', 'Choose from 1 to 99 percent');
  if (c.type === 'flat' && (c.value < 100 || c.value > 1_000_000_000)) {
    problem('value', 'Choose at least one rupee');
  }
  if (c.validFrom && c.validTo && c.validTo <= c.validFrom) {
    problem('validTo', 'The last day must not be before the first day');
  }
};

const createSchema = fields
  .extend({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{4,20}$/, 'Use 4 to 20 letters and numbers'),
  })
  .superRefine(checkFields);
/** The code cannot change: people may already have it. */
const updateSchema = fields.superRefine(checkFields);

async function assertItemsExist(tx: Prisma.TransactionClient, itemIds: string[]) {
  const where = { id: { in: itemIds } };
  const [courses, bundles] = [
    await tx.course.count({ where: { ...where, deletedAt: null } }),
    await tx.bundle.count({ where }),
  ];
  if (courses + bundles !== itemIds.length) {
    throw new AppError(400, 'INVALID_REFERENCE', 'A chosen course or bundle does not exist any more');
  }
}

async function findCoupon(tx: Prisma.TransactionClient, rawId: unknown) {
  const coupon = await tx.coupon.findUnique({ where: { id: id.parse(rawId) } });
  if (!coupon) throw new AppError(404, 'COUPON_NOT_FOUND', 'Coupon not found');
  return coupon;
}

async function toCouponRows(coupons: Prisma.CouponGetPayload<object>[]) {
  const itemIds = coupons.flatMap((c) => c.itemIds);
  const [titles, used] = await Promise.all([
    loadTitles(itemIds, itemIds),
    prisma.order.groupBy({
      by: ['couponId'],
      where: { couponId: { in: coupons.map((c) => c.id) }, ...usedCoupon },
      _count: { _all: true },
    }),
  ]);
  return coupons.map(({ itemIds: ids, createdAt: _c, updatedAt: _u, ...coupon }) => ({
    ...coupon,
    minAmountPaise: coupon.minAmountPaise === null ? null : Number(coupon.minAmountPaise),
    items: ids.map((itemId) => ({ id: itemId, title: titles.get(itemId) ?? 'Deleted item' })),
    usedCount: used.find((u) => u.couponId === coupon.id)?._count._all ?? 0,
  }));
}

adminCouponsRouter.get('/coupons', async (req, res, next) => {
  try {
    const { q, ...paging } = searchSchema.parse(req.query);
    const where: Prisma.CouponWhereInput = q ? { code: contains(q) } : {};
    const [total, coupons] = await Promise.all([
      prisma.coupon.count({ where }),
      prisma.coupon.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
      }),
    ]);
    res.status(200).json({ coupons: await toCouponRows(coupons), total, ...paging });
  } catch (err) {
    next(err);
  }
});

adminCouponsRouter.post('/coupons', async (req, res, next) => {
  try {
    const input = createSchema.parse(req.body);
    const coupon = await prisma.$transaction(async (tx) => {
      await assertItemsExist(tx, input.itemIds);
      const created = await tx.coupon.create({ data: input });
      await audit(tx, req, 'coupon.created', { type: 'coupon', id: created.id }, {
        name: input.code,
        discount: { type: input.type, value: input.value },
      });
      return created;
    });
    res.status(201).json({ coupon: (await toCouponRows([coupon]))[0] });
  } catch (err) {
    const taken = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
    next(taken ? new AppError(409, 'COUPON_EXISTS', 'This code already exists') : err);
  }
});

adminCouponsRouter.put('/coupons/:id', async (req, res, next) => {
  try {
    const input = updateSchema.parse(req.body);
    const coupon = await prisma.$transaction(async (tx) => {
      const before = await findCoupon(tx, req.params.id);
      const added = input.itemIds.filter((itemId) => !before.itemIds.includes(itemId));
      await assertItemsExist(tx, added);
      const updated = await tx.coupon.update({ where: { id: before.id }, data: input });
      const text = (value: unknown) => (value === null ? '' : String(value));
      const changed = (Object.keys(input) as (keyof Fields)[]).filter((key) =>
        input[key] instanceof Date || before[key] instanceof Date
          ? input[key]?.valueOf() !== before[key]?.valueOf()
          : text(input[key]) !== text(before[key]),
      );
      if (changed.length > 0) {
        await audit(tx, req, 'coupon.updated', { type: 'coupon', id: before.id }, {
          name: before.code,
          changed,
          ...((changed.includes('value') || changed.includes('type')) && {
            discount: {
              from: { type: before.type, value: before.value },
              to: { type: input.type, value: input.value },
            },
          }),
        });
      }
      return updated;
    });
    res.status(200).json({ coupon: (await toCouponRows([coupon]))[0] });
  } catch (err) {
    next(err);
  }
});

adminCouponsRouter.delete('/coupons/:id', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const coupon = await findCoupon(tx, req.params.id);
      if ((await tx.order.count({ where: { couponId: coupon.id } })) > 0) {
        throw new AppError(
          409,
          'COUPON_HAS_ORDERS',
          'This coupon has been used in an order, so it cannot be deleted. Turn it off instead.',
        );
      }
      await tx.coupon.delete({ where: { id: coupon.id } });
      await audit(tx, req, 'coupon.deleted', { type: 'coupon', id: coupon.id }, {
        name: coupon.code,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
