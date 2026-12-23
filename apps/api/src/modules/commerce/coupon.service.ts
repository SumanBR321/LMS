import type { Prisma } from '@prisma/client';
import { AppError } from '../../middleware/error.js';

/** How long an unpaid order holds its place in a coupon's limits. */
const HOLD_MS = 30 * 60 * 1000;
/** Razorpay does not take payments below one rupee. */
const MIN_PAYMENT_PAISE = 100n;

/** Orders that used a coupon for good. */
export const usedCoupon = {
  status: { in: ['paid', 'refunded', 'partially_refunded'] },
} satisfies Prisma.OrderWhereInput;

const refuse = (message: string) => new AppError(400, 'INVALID_COUPON', message);

/**
 * Works out a coupon's discount, or explains why it cannot be used. The coupon row stays locked
 * until the transaction ends, so two orders at the same moment cannot both take the last use.
 */
export async function applyCoupon(
  tx: Prisma.TransactionClient,
  input: { code: string; userId: string; itemId: string; subtotalPaise: bigint },
): Promise<{ id: string; code: string; discountPaise: bigint }> {
  const { userId, itemId, subtotalPaise } = input;
  const code = input.code.toUpperCase();
  await tx.$queryRaw`SELECT "id" FROM "Coupon" WHERE "code" = ${code} FOR UPDATE`;
  const coupon = await tx.coupon.findUnique({ where: { code } });
  const now = new Date();
  if (
    !coupon?.active ||
    (coupon.validFrom && coupon.validFrom > now) ||
    (coupon.validTo && coupon.validTo < now)
  ) {
    // The same answer for all of these, so that guessing does not reveal which codes exist.
    throw refuse('This coupon is not valid or has expired');
  }
  if (coupon.itemIds.length > 0 && !coupon.itemIds.includes(itemId)) {
    throw refuse('This coupon does not work for this item');
  }
  if (coupon.minAmountPaise && subtotalPaise < coupon.minAmountPaise) {
    throw refuse('This order is too small for this coupon');
  }

  const open = {
    status: { in: ['created', 'pending'] },
    createdAt: { gt: new Date(now.getTime() - HOLD_MS) },
  } satisfies Prisma.OrderWhereInput;
  const counted: Prisma.OrderWhereInput = {
    couponId: coupon.id,
    OR: [usedCoupon, open],
    // Trying again to buy the same thing replaces the earlier unpaid attempt.
    NOT: { ...open, userId, items: { some: { itemId } } },
  };
  if ((await tx.order.count({ where: { ...counted, userId } })) >= coupon.perUserLimit) {
    throw refuse(
      'You have already used this coupon. If you just started another order with it, finish that one or try again in 30 minutes',
    );
  }
  if (
    coupon.maxRedemptions !== null &&
    (await tx.order.count({ where: counted })) >= coupon.maxRedemptions
  ) {
    throw refuse('This coupon has been used up');
  }

  const discountPaise =
    coupon.type === 'percent' ? (subtotalPaise * BigInt(coupon.value)) / 100n : BigInt(coupon.value);
  if (subtotalPaise - discountPaise < MIN_PAYMENT_PAISE) {
    throw refuse('This coupon is worth more than this order');
  }
  return { id: coupon.id, code, discountPaise };
}
