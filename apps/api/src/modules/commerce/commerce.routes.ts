import crypto from 'node:crypto';
import { Router } from 'express';
import type { Order, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { env } from '../../config/env.js';
import { pageOf, pageSchema } from '../../lib/paging.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { checkoutLimiter } from '../../middleware/rateLimit.js';
import { availableBundle } from '../catalog/catalog.routes.js';
import { hasAccess } from '../learning/enrollment.service.js';
import { getContact } from '../settings/settings.service.js';
import { applyCoupon } from './coupon.service.js';

export const commerceRouter = Router();

const createOrderSchema = z
  .object({
    itemType: z.enum(['course', 'bundle']),
    itemId: z.string().uuid(),
    couponCode: z.string().trim().max(40).optional(),
  })
  .strict();

const itemSchema = createOrderSchema.pick({ itemType: true, itemId: true });

/** The current name, price and courses, from the database only (SECURITY-RULES.md Part C-1). */
async function getItem(
  tx: Prisma.TransactionClient,
  itemType: 'course' | 'bundle',
  itemId: string,
): Promise<{ title: string; pricePaise: bigint; courseIds: string[] }> {
  const select = { title: true, pricePaise: true };
  if (itemType === 'course') {
    const course = await tx.course.findFirst({
      where: { id: itemId, status: 'published', deletedAt: null },
      select,
    });
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
    return { ...course, courseIds: [itemId] };
  }
  const bundle = await tx.bundle.findFirst({
    where: { id: itemId, ...availableBundle },
    select: { ...select, courses: { select: { courseId: true } } },
  });
  if (!bundle) throw new AppError(404, 'BUNDLE_NOT_FOUND', 'Bundle not found');
  return { ...bundle, courseIds: bundle.courses.map((c) => c.courseId) };
}

/** What the browser needs to open Razorpay for an order. */
const toCheckout = (order: Order) => ({
  id: order.id,
  status: order.status,
  totalPaise: Number(order.totalPaise),
  razorpayOrderId: order.razorpayOrderId,
  keyId: env.RAZORPAY_KEY_ID,
});

/** Shows what a coupon would take off. Creating the order checks everything again. */
commerceRouter.post(
  '/coupons/validate',
  requireAuth,
  requireCsrf,
  checkoutLimiter,
  async (req, res, next) => {
    try {
      const { itemType, itemId, code } = itemSchema
        .extend({ code: z.string().trim().min(1).max(40) })
        .strict()
        .parse(req.body);
      const quote = await prisma.$transaction(async (tx) => {
        const { pricePaise: subtotalPaise } = await getItem(tx, itemType, itemId);
        const coupon = await applyCoupon(tx, {
          code,
          userId: req.auth!.sub,
          itemId,
          subtotalPaise,
        });
        return {
          code: coupon.code,
          subtotalPaise: Number(subtotalPaise),
          discountPaise: Number(coupon.discountPaise),
          totalPaise: Number(subtotalPaise - coupon.discountPaise),
        };
      });
      res.status(200).json({ quote });
    } catch (err) {
      next(err);
    }
  },
);

commerceRouter.post('/orders', requireAuth, requireCsrf, checkoutLimiter, async (req, res, next) => {
  try {
    const idempotencyKey = req.header('idempotency-key');
    if (!idempotencyKey || idempotencyKey.length > 100) {
      throw new AppError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Idempotency-Key header is required');
    }

    const input = createOrderSchema.parse(req.body);
    const userId = req.auth!.sub;

    const buyer = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { emailVerifiedAt: true },
    });
    if (!buyer.emailVerifiedAt) {
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before buying a course');
    }

    const key = { userId_idempotencyKey: { userId, idempotencyKey } };
    const existing = await prisma.order.findUnique({ where: key });
    if (existing) {
      res.status(200).json({ order: toCheckout(existing) });
      return;
    }

    const { itemType, itemId } = input;
    if (itemType === 'course') {
      const owned = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: itemId } },
      });
      if (hasAccess(owned)) {
        throw new AppError(409, 'ALREADY_ENROLLED', 'You already have this course');
      }
    }

    // One transaction, so the coupon stays locked until this order counts towards its limits.
    const order = await prisma.$transaction(async (tx) => {
      const item = await getItem(tx, itemType, itemId);
      const subtotalPaise = item.pricePaise;
      const coupon = input.couponCode
        ? await applyCoupon(tx, { code: input.couponCode, userId, itemId, subtotalPaise })
        : null;
      const discountPaise = coupon?.discountPaise ?? 0n;
      const totalPaise = subtotalPaise - discountPaise;
      if (totalPaise <= 0n) {
        // No payment means no webhook, and only the webhook may mark an order paid (PRD-1).
        throw new AppError(400, 'ZERO_TOTAL_UNSUPPORTED', 'This order cannot be checked out online');
      }
      // Two clicks at once: the second one waits here, then finds the first one's order.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${userId} ${idempotencyKey}`}))`;
      const twin = await tx.order.findUnique({ where: key });
      if (twin) return twin;
      return tx.order.create({
        data: {
          userId,
          status: 'created',
          subtotalPaise,
          discountPaise,
          taxPaise: 0n,
          totalPaise,
          couponId: coupon?.id ?? null,
          razorpayOrderId: `order_rzp_${crypto.randomBytes(8).toString('hex')}`,
          idempotencyKey,
          items: {
            create: {
              itemType,
              itemId,
              title: item.title,
              courseIds: item.courseIds,
              pricePaise: subtotalPaise,
            },
          },
        },
      });
    });

    res.status(201).json({ order: toCheckout(order) });
  } catch (err) {
    next(err);
  }
});

/** What a learner sees of their own order. */
const orderSelect = {
  id: true,
  number: true,
  status: true,
  subtotalPaise: true,
  discountPaise: true,
  taxPaise: true,
  totalPaise: true,
  createdAt: true,
  items: { select: { itemType: true, title: true, pricePaise: true } },
} satisfies Prisma.OrderSelect;

const toOrder = <T extends Prisma.OrderGetPayload<{ select: typeof orderSelect }>>(order: T) => ({
  ...order,
  subtotalPaise: Number(order.subtotalPaise),
  discountPaise: Number(order.discountPaise),
  taxPaise: Number(order.taxPaise),
  totalPaise: Number(order.totalPaise),
  items: order.items.map((i) => ({ ...i, pricePaise: Number(i.pricePaise) })),
});

commerceRouter.get('/orders', requireAuth, async (req, res, next) => {
  try {
    const paging = pageSchema.parse(req.query);
    const where = { userId: req.auth!.sub };
    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { number: 'desc' },
        ...pageOf(paging),
        select: orderSelect,
      }),
    ]);
    res.status(200).json({ orders: orders.map(toOrder), total, ...paging });
  } catch (err) {
    next(err);
  }
});

/** One order with everything its receipt shows. */
commerceRouter.get('/orders/:id', requireAuth, async (req, res, next) => {
  try {
    const [order, seller] = await Promise.all([
      prisma.order.findFirst({
        where: { id: z.string().uuid().parse(req.params.id), userId: req.auth!.sub },
        select: {
          ...orderSelect,
          user: { select: { fullName: true, email: true } },
          payments: {
            orderBy: { createdAt: 'asc' },
            take: 1,
            select: { razorpayPaymentId: true, method: true, capturedAt: true },
          },
        },
      }),
      getContact(),
    ]);
    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');

    const { user: buyer, payments, ...fields } = order;
    res.status(200).json({ order: { ...toOrder(fields), buyer, payment: payments[0] ?? null }, seller });
  } catch (err) {
    next(err);
  }
});

// Advisory checkout verification only — NEVER grants enrollment (SECURITY-RULES.md Part C-8)
commerceRouter.post('/orders/:id/verify', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const { razorpay_payment_id, razorpay_signature } = z
      .object({
        razorpay_payment_id: z.string().min(1),
        razorpay_signature: z.string().min(1),
      })
      .strict()
      .parse(req.body);

    const order = await prisma.order.findFirst({
      where: { id: z.string().uuid().parse(req.params.id), userId: req.auth!.sub },
    });
    if (!order || !order.razorpayOrderId) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    if (!env.RAZORPAY_KEY_SECRET) {
      throw new AppError(500, 'PAYMENT_CONFIG_ERROR', 'Payment verification is not configured');
    }

    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${order.razorpayOrderId}|${razorpay_payment_id}`)
      .digest('hex');

    const a = Buffer.from(expected);
    const b = Buffer.from(razorpay_signature);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError(400, 'INVALID_SIGNATURE', 'Payment signature verification failed');
    }

    if (order.status === 'created') {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: 'pending' },
      });
    }

    res.status(200).json({ status: 'pending', advisory: true });
  } catch (err) {
    next(err);
  }
});
