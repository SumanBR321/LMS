import type { Prisma } from '@prisma/client';
import { learnerSelect } from './people.js';

/** What an administrator sees of one order. Reads with `toOrderRows`. */
export const orderSelect = {
  id: true,
  number: true,
  status: true,
  totalPaise: true,
  razorpayOrderId: true,
  createdAt: true,
  user: { select: learnerSelect },
  items: { select: { title: true } },
  payments: {
    orderBy: { createdAt: 'asc' },
    select: { razorpayPaymentId: true, method: true, amountPaise: true, capturedAt: true },
  },
} satisfies Prisma.OrderSelect;

export function toOrderRows(orders: Prisma.OrderGetPayload<{ select: typeof orderSelect }>[]) {
  return orders.map(({ user, items: orderItems, payments, totalPaise, ...order }) => ({
    ...order,
    totalPaise: Number(totalPaise),
    learner: user,
    items: orderItems.map((i) => i.title),
    payments: payments.map((p) => ({ ...p, amountPaise: Number(p.amountPaise) })),
  }));
}
