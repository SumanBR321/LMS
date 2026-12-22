import crypto from 'node:crypto';
import express, { Router } from 'express';
import { prisma } from '../../db/prisma.js';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { AppError } from '../../middleware/error.js';

export const webhookRouter = Router();

webhookRouter.post(
  '/razorpay',
  express.raw({ type: 'application/json', limit: '256kb' }),
  async (req, res, next) => {
    try {
      const signature = req.header('x-razorpay-signature');
      if (!signature || !env.RAZORPAY_WEBHOOK_SECRET || !Buffer.isBuffer(req.body)) {
        throw new AppError(400, 'WEBHOOK_SIGNATURE_MISSING', 'Invalid webhook request');
      }

      const expected = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(req.body)
        .digest('hex');

      const a = Buffer.from(expected);
      const b = Buffer.from(signature);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        logger.warn({ requestId: res.locals.requestId }, 'Invalid Razorpay webhook signature');
        throw new AppError(401, 'WEBHOOK_SIGNATURE_INVALID', 'Invalid webhook signature');
      }

      const payload = JSON.parse(req.body.toString('utf8')) as {
        event: string;
        payload?: {
          payment?: {
            entity?: {
              id: string;
              order_id?: string;
              amount: number;
              currency: string;
              method?: string;
              status?: string;
            };
          };
        };
      };

      const paymentEntity = payload.payload?.payment?.entity;
      const eventId =
        req.header('x-razorpay-event-id') ??
        `${payload.event}:${paymentEntity?.id ?? crypto.randomUUID()}`;

      // Idempotency: dedupe by eventId
      const existingEvent = await prisma.webhookEvent.findUnique({ where: { eventId } });
      if (existingEvent) {
        res.status(200).json({ ok: true, duplicate: true });
        return;
      }

      await prisma.webhookEvent.create({
        data: {
          provider: 'razorpay',
          eventId,
          eventType: payload.event,
          payload: payload as object,
          signatureValid: true,
          status: 'received',
        },
      });

      if (
        (payload.event === 'payment.captured' || payload.event === 'order.paid') &&
        paymentEntity?.order_id
      ) {
        const order = await prisma.order.findUnique({
          where: { razorpayOrderId: paymentEntity.order_id },
          include: { items: true },
        });

        if (!order) {
          logger.error({ razorpayOrderId: paymentEntity.order_id }, 'Webhook order not found');
          res.status(200).json({ ok: true, ignored: true });
          return;
        }

        if (BigInt(paymentEntity.amount) !== order.totalPaise || paymentEntity.currency !== 'INR') {
          logger.error(
            { orderId: order.id, expected: order.totalPaise.toString(), got: paymentEntity.amount },
            'Webhook amount/currency mismatch',
          );
          await prisma.webhookEvent.update({
            where: { eventId },
            data: { status: 'failed', error: 'Amount or currency mismatch' },
          });
          res.status(200).json({ ok: true, flagged: true });
          return;
        }

        await prisma.$transaction(async (tx) => {
          await tx.payment.upsert({
            where: { razorpayPaymentId: paymentEntity.id },
            update: { status: 'captured', capturedAt: new Date() },
            create: {
              orderId: order.id,
              razorpayPaymentId: paymentEntity.id,
              method: paymentEntity.method ?? null,
              status: 'captured',
              amountPaise: BigInt(paymentEntity.amount),
              capturedAt: new Date(),
            },
          });

          await tx.order.update({
            where: { id: order.id },
            data: { status: 'paid' },
          });

          for (const item of order.items) {
            if (item.itemType === 'course') {
              await tx.enrollment.upsert({
                where: { userId_courseId: { userId: order.userId, courseId: item.itemId } },
                update: { status: 'active', orderId: order.id },
                create: {
                  userId: order.userId,
                  courseId: item.itemId,
                  orderId: order.id,
                  source: 'purchase',
                  status: 'active',
                },
              });
            } else if (item.itemType === 'bundle') {
              const bundleCourses = await tx.bundleCourse.findMany({
                where: { bundleId: item.itemId },
                select: { courseId: true },
              });
              for (const bc of bundleCourses) {
                await tx.enrollment.upsert({
                  where: { userId_courseId: { userId: order.userId, courseId: bc.courseId } },
                  update: { status: 'active', orderId: order.id },
                  create: {
                    userId: order.userId,
                    courseId: bc.courseId,
                    orderId: order.id,
                    source: 'bundle',
                    status: 'active',
                  },
                });
              }
            }
          }

          await tx.webhookEvent.update({
            where: { eventId },
            data: { status: 'processed', processedAt: new Date() },
          });
        });
      }

      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
);
