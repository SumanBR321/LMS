import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { env } from '../../config/env.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { availableBundle } from '../catalog/catalog.routes.js';
import { hasAccess } from '../learning/enrollment.service.js';

export const commerceRouter = Router();

const createOrderSchema = z
  .object({
    itemType: z.enum(['course', 'bundle']),
    itemId: z.string().uuid(),
    couponCode: z.string().trim().max(40).optional(),
  })
  .strict();

commerceRouter.post('/orders', requireAuth, requireCsrf, async (req, res, next) => {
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

    const existing = await prisma.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
    });
    if (existing) {
      res.status(200).json({
        order: {
          id: existing.id,
          status: existing.status,
          totalPaise: Number(existing.totalPaise),
          razorpayOrderId: existing.razorpayOrderId,
          keyId: env.RAZORPAY_KEY_ID,
        },
      });
      return;
    }

    // Server-side price lookup only (SECURITY-RULES.md Part C-1)
    let subtotalPaise: bigint;
    if (input.itemType === 'course') {
      const course = await prisma.course.findFirst({
        where: { id: input.itemId, status: 'published', deletedAt: null },
        select: { pricePaise: true },
      });
      if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
      const owned = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: input.itemId } },
      });
      if (hasAccess(owned)) {
        throw new AppError(409, 'ALREADY_ENROLLED', 'You already have this course');
      }
      subtotalPaise = course.pricePaise;
    } else {
      const bundle = await prisma.bundle.findFirst({
        where: { id: input.itemId, ...availableBundle },
        select: { pricePaise: true },
      });
      if (!bundle) throw new AppError(404, 'BUNDLE_NOT_FOUND', 'Bundle not found');
      subtotalPaise = bundle.pricePaise;
    }

    let discountPaise = 0n;
    let couponId: string | null = null;
    if (input.couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: input.couponCode.toUpperCase() },
      });
      const now = new Date();
      if (
        !coupon ||
        !coupon.active ||
        (coupon.validFrom && coupon.validFrom > now) ||
        (coupon.validTo && coupon.validTo < now)
      ) {
        throw new AppError(400, 'INVALID_COUPON', 'Coupon is invalid or expired');
      }
      couponId = coupon.id;
      if (coupon.type === 'percent') {
        discountPaise = (subtotalPaise * BigInt(coupon.value)) / 100n;
      } else {
        discountPaise = BigInt(coupon.value) * 100n;
      }
      if (discountPaise > subtotalPaise) discountPaise = subtotalPaise;
    }

    const totalPaise = subtotalPaise - discountPaise;
    if (totalPaise <= 0n) {
      // No payment means no webhook, and only the webhook may mark an order paid (PRD-1).
      throw new AppError(400, 'ZERO_TOTAL_UNSUPPORTED', 'This order cannot be checked out online');
    }
    const razorpayOrderId = `order_rzp_${crypto.randomBytes(8).toString('hex')}`;

    const order = await prisma.order.create({
      data: {
        userId,
        status: 'created',
        subtotalPaise,
        discountPaise,
        taxPaise: 0n,
        totalPaise,
        couponId,
        razorpayOrderId,
        idempotencyKey,
        items: {
          create: {
            itemType: input.itemType,
            itemId: input.itemId,
            pricePaise: subtotalPaise,
          },
        },
      },
    });

    res.status(201).json({
      order: {
        id: order.id,
        status: order.status,
        totalPaise: Number(order.totalPaise),
        razorpayOrderId: order.razorpayOrderId,
        keyId: env.RAZORPAY_KEY_ID,
      },
    });
  } catch (err) {
    next(err);
  }
});

commerceRouter.get('/orders', requireAuth, async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.auth!.sub },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });

    res.status(200).json({
      orders: orders.map((o) => ({
        ...o,
        subtotalPaise: Number(o.subtotalPaise),
        discountPaise: Number(o.discountPaise),
        taxPaise: Number(o.taxPaise),
        totalPaise: Number(o.totalPaise),
        items: o.items.map((i) => ({ ...i, pricePaise: Number(i.pricePaise) })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

commerceRouter.get('/orders/:id', requireAuth, async (req, res, next) => {
  try {
    const order = await prisma.order.findFirst({
      where: { id: String(req.params.id), userId: req.auth!.sub },
      include: { items: true },
    });
    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');

    res.status(200).json({
      order: {
        ...order,
        subtotalPaise: Number(order.subtotalPaise),
        discountPaise: Number(order.discountPaise),
        taxPaise: Number(order.taxPaise),
        totalPaise: Number(order.totalPaise),
        items: order.items.map((i) => ({ ...i, pricePaise: Number(i.pricePaise) })),
      },
    });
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
      where: { id: String(req.params.id), userId: req.auth!.sub },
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
