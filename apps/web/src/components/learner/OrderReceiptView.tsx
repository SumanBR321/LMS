'use client';

import { Printer } from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime, formatOrderNumber } from '@jaskron/shared';
import { BackLink, NotFoundState } from '@/components/admin/PageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ApiError } from '@/lib/api-client';
import { hasReceipt, paymentMethod, type OrderReceipt } from '@/lib/orders-api';
import { useApi } from '@/lib/use-api';

/** Printing hides everything around the receipt, so "Save as PDF" gives a clean page. */
export function OrderReceiptView({ id }: { id: string }) {
  const { data, error, reload } = useApi<OrderReceipt>(`/orders/${id}`);

  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return <NotFoundState title="Order not found" href="/orders" back="Back to orders" />;
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { order, seller } = data;
  const { payment, buyer } = order;
  const paid = hasReceipt(order);
  const facts: [string, string][] = [
    ['Order no.', formatOrderNumber(order.number)],
    [paid ? 'Paid on' : 'Ordered on', formatIstDateTime(payment?.capturedAt ?? order.createdAt)],
    ['Billed to', `${buyer.fullName}\n${buyer.email}`],
  ];
  if (payment) {
    const method = payment.method ? `${paymentMethod(payment.method)}, ` : '';
    facts.push(['Payment', `${method}${payment.razorpayPaymentId}`]);
  }

  return (
    <div className="mx-auto max-w-[720px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <BackLink href="/orders">Back to orders</BackLink>
        {paid && (
          <Button
            variant="secondary"
            size="md"
            leadingIcon={<Printer className="h-4 w-4" aria-hidden="true" />}
            onClick={() => window.print()}
          >
            Print or save as PDF
          </Button>
        )}
      </div>

      <Card className="print:border-0 print:p-0">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-[var(--orange-600)] pb-5">
          <div className="min-w-0 text-sm text-[var(--text-secondary)]">
            <p className="text-lg font-semibold text-[var(--text-heading)]">
              JASKRON Technologies Pvt Ltd
            </p>
            {seller.address && <p className="mt-1 whitespace-pre-line break-words">{seller.address}</p>}
            {seller.supportEmail && <p className="mt-1 break-words">{seller.supportEmail}</p>}
          </div>
          <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
            <h2 className="text-lg font-semibold text-[var(--text-heading)]">
              {paid ? 'Receipt' : 'Order'}
            </h2>
            <StatusBadge kind="order" status={order.status} />
          </div>
        </div>

        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
              <dd className="mt-0.5 font-medium whitespace-pre-line break-words text-[var(--text-heading)]">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <table className="mt-6 w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-default)] text-xs text-[var(--text-secondary)]">
              <th scope="col" className="py-2 pr-4 font-semibold">
                Item
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.title} className="border-b border-[var(--border-subtle)]">
                <td className="py-3 pr-4">
                  <span className="font-medium text-[var(--text-heading)]">{item.title}</span>
                  <span className="block text-xs text-[var(--text-secondary)]">
                    {item.itemType === 'bundle' ? 'Bundle' : 'Course'}
                  </span>
                </td>
                <td className="py-3 text-right align-top tabular-nums text-[var(--text-heading)]">
                  {formatInrFromPaise(item.pricePaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-4 ml-auto max-w-[280px] space-y-2 text-sm tabular-nums">
          {order.discountPaise > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--text-secondary)]">Coupon discount</dt>
              <dd>-{formatInrFromPaise(order.discountPaise)}</dd>
            </div>
          )}
          {order.taxPaise > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--text-secondary)]">Tax</dt>
              <dd>{formatInrFromPaise(order.taxPaise)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 text-base font-semibold text-[var(--text-heading)]">
            <dt>{paid ? 'Total paid' : 'Total'}</dt>
            <dd>{formatInrFromPaise(order.totalPaise)}</dd>
          </div>
        </dl>

        <p className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)]">
          {paid
            ? 'This is a payment receipt, not a tax invoice.'
            : 'This order has not been paid, so there is no receipt.'}
        </p>
      </Card>
    </div>
  );
}
