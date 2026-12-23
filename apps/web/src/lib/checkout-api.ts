import { apiClient } from '@/lib/api-client';

export interface CouponQuote {
  code: string;
  subtotalPaise: number;
  discountPaise: number;
  totalPaise: number;
}

/** What a coupon takes off. The API works it out again when the order is made. */
export const checkCoupon = (item: { itemType: 'course' | 'bundle'; itemId: string }, code: string) =>
  apiClient<{ quote: CouponQuote }>('/coupons/validate', {
    method: 'POST',
    body: JSON.stringify({ ...item, code }),
  }).then((res) => res.quote);
