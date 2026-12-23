import type { OrderStatus } from '@/lib/admin-api';
import type { ContactDetails } from '@/lib/catalog';

export interface MyOrder {
  id: string;
  number: number;
  status: OrderStatus;
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
  createdAt: string;
  items: { itemType: 'course' | 'bundle'; title: string; pricePaise: number }[];
}

/** One order with everything its receipt shows. */
export interface OrderReceipt {
  order: MyOrder & {
    buyer: { fullName: string; email: string };
    payment: {
      razorpayPaymentId: string;
      method: string | null;
      capturedAt: string | null;
    } | null;
  };
  seller: ContactDetails;
}

/** Only orders that were paid have a receipt, also when the money was returned later. */
export const hasReceipt = (order: Pick<MyOrder, 'status'>) =>
  ['paid', 'refunded', 'partially_refunded'].includes(order.status);

const METHODS: Record<string, string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  wallet: 'Wallet',
  emi: 'EMI',
};
export const paymentMethod = (method: string) => METHODS[method] ?? method;
