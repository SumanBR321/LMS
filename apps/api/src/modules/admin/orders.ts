import type { Prisma } from '@prisma/client';
import { learnerSelect, loadTitles } from './people.js';

/** What an administrator sees of one order. Reads with `toOrderRows`. */
export const orderSelect = {
  id: true,
  status: true,
  totalPaise: true,
  razorpayOrderId: true,
  createdAt: true,
  user: { select: learnerSelect },
  items: { select: { itemType: true, itemId: true } },
  payments: {
    orderBy: { createdAt: 'asc' },
    select: { razorpayPaymentId: true, method: true, amountPaise: true, capturedAt: true },
  },
} satisfies Prisma.OrderSelect;

export async function toOrderRows(
  orders: Prisma.OrderGetPayload<{ select: typeof orderSelect }>[],
) {
  const items = orders.flatMap((o) => o.items);
  const idsOf = (type: string) => items.filter((i) => i.itemType === type).map((i) => i.itemId);
  const titles = await loadTitles(idsOf('course'), idsOf('bundle'));
  return orders.map(({ user, items: orderItems, payments, totalPaise, ...order }) => ({
    ...order,
    totalPaise: Number(totalPaise),
    learner: user,
    items: orderItems.map((i) => titles.get(i.itemId) ?? `Deleted ${i.itemType}`),
    payments: payments.map((p) => ({ ...p, amountPaise: Number(p.amountPaise) })),
  }));
}
