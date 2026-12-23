import type { Prisma } from '@prisma/client';
import { formatInrFromPaise, formatOrderNumber } from '@jaskron/shared';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { logger } from '../../lib/logger.js';
import { accessUntil } from '../learning/enrollment.service.js';
import { notify } from '../notifications/notify.js';

// Razorpay adds fields over time, so unknown keys are ignored here rather than rejected.
export const webhookPayloadSchema = z.object({
  event: z.string().min(1).max(100),
  payload: z
    .object({
      payment: z
        .object({
          entity: z.object({
            id: z.string().min(1).max(100),
            order_id: z.string().min(1).max(100).nullish(),
            amount: z.number().int().nonnegative(),
            currency: z.string().length(3),
            method: z.string().max(50).nullish(),
          }),
        })
        .optional(),
    })
    .optional(),
});

export type WebhookPayload = z.infer<typeof webhookPayloadSchema>;
type PaymentEntity = NonNullable<NonNullable<WebhookPayload['payload']>['payment']>['entity'];

export type WebhookOutcome = 'processed' | 'ignored' | 'flagged' | 'duplicate';

const CAPTURE_EVENTS = new Set(['payment.captured', 'order.paid']);
const PAYABLE_STATUSES = new Set(['created', 'pending', 'failed']);

/**
 * Applies one signature-verified event. The event row is locked and every change commits with it,
 * so a crash leaves the event `received` and Razorpay's retry processes it again.
 */
export async function processWebhookEvent(
  eventId: string,
  payload: WebhookPayload,
): Promise<WebhookOutcome> {
  await prisma.webhookEvent.createMany({
    data: {
      provider: 'razorpay',
      eventId,
      eventType: payload.event,
      payload: payload as Prisma.InputJsonValue,
      signatureValid: true,
    },
    skipDuplicates: true,
  });

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "WebhookEvent" WHERE "eventId" = ${eventId} FOR UPDATE`;
    const event = await tx.webhookEvent.findUniqueOrThrow({ where: { eventId } });
    if (event.status !== 'received') return 'duplicate';

    const { outcome, error } = await applyEvent(tx, payload);
    await tx.webhookEvent.update({
      where: { eventId },
      data: {
        status: outcome === 'flagged' ? 'failed' : outcome,
        error: error ?? null,
        attempts: { increment: 1 },
        processedAt: new Date(),
      },
    });
    if (outcome === 'flagged') {
      logger.error({ eventId, reason: error }, 'Razorpay webhook needs manual review');
    }
    return outcome;
  });
}

interface ApplyResult {
  outcome: Exclude<WebhookOutcome, 'duplicate'>;
  error?: string;
}

async function applyEvent(
  tx: Prisma.TransactionClient,
  payload: WebhookPayload,
): Promise<ApplyResult> {
  const payment = payload.payload?.payment?.entity;
  const isCapture = CAPTURE_EVENTS.has(payload.event);
  if (!isCapture && payload.event !== 'payment.failed') return { outcome: 'ignored' };
  if (!payment?.order_id) return { outcome: 'flagged', error: 'Payment has no order id' };

  // Serialises concurrent events for the same order (payment.captured and order.paid arrive together).
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "razorpayOrderId" = ${payment.order_id} FOR UPDATE`;
  const order = await tx.order.findUnique({
    where: { razorpayOrderId: payment.order_id },
    include: { items: true },
  });
  if (!order) return { outcome: 'flagged', error: 'Order not found' };

  if (!isCapture) {
    // A late failure must never undo a paid order.
    await tx.order.updateMany({
      where: { id: order.id, status: { in: ['created', 'pending'] } },
      data: { status: 'failed' },
    });
    return { outcome: 'processed' };
  }

  if (BigInt(payment.amount) !== order.totalPaise || payment.currency !== 'INR') {
    return { outcome: 'flagged', error: 'Amount or currency mismatch' };
  }

  const known = await tx.payment.findUnique({ where: { razorpayPaymentId: payment.id } });
  if (known) {
    // Already applied. Re-running would undo a later refund or revocation.
    return known.orderId === order.id
      ? { outcome: 'processed' }
      : { outcome: 'flagged', error: 'Payment belongs to another order' };
  }

  await recordPayment(tx, order.id, payment);

  if (!PAYABLE_STATUSES.has(order.status)) {
    return { outcome: 'flagged', error: `Second payment for an order that is ${order.status}` };
  }

  await tx.order.update({ where: { id: order.id }, data: { status: 'paid' } });
  await enrollOrderItems(tx, order);
  await notify(tx, order.userId, {
    title: `You're enrolled: ${order.items.map((i) => i.title).join(', ')}`,
    body: `We received your payment of ${formatInrFromPaise(Number(order.totalPaise))} for order ${formatOrderNumber(order.number)}.\nOpen My Courses to start learning.`,
    link: `/orders/${order.id}`,
    linkLabel: 'View receipt',
  });
  return { outcome: 'processed' };
}

async function recordPayment(
  tx: Prisma.TransactionClient,
  orderId: string,
  payment: PaymentEntity,
): Promise<void> {
  await tx.payment.create({
    data: {
      orderId,
      razorpayPaymentId: payment.id,
      method: payment.method ?? null,
      status: 'captured',
      amountPaise: BigInt(payment.amount),
      capturedAt: new Date(),
    },
  });
}

async function enrollOrderItems(
  tx: Prisma.TransactionClient,
  order: Prisma.OrderGetPayload<{ include: { items: true } }>,
): Promise<void> {
  for (const item of order.items) {
    // The courses that were in the bundle when it was ordered, not the ones in it now.
    for (const courseId of item.courseIds) {
      const key = { userId_courseId: { userId: order.userId, courseId } };
      const [course, existing] = [
        await tx.course.findUniqueOrThrow({
          where: { id: courseId },
          select: { accessDays: true },
        }),
        await tx.enrollment.findUnique({ where: key }),
      ];
      const expiresAt = accessUntil(course.accessDays, existing);
      await tx.enrollment.upsert({
        where: key,
        update: {
          status: existing?.completedAt ? 'completed' : 'active',
          orderId: order.id,
          expiresAt,
        },
        create: {
          userId: order.userId,
          courseId,
          orderId: order.id,
          source: item.itemType === 'bundle' ? 'bundle' : 'purchase',
          status: 'active',
          expiresAt,
        },
      });
    }
  }
}
