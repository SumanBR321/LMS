import Link from 'next/link';
import { formatInrFromPaise, formatIstDateTime } from '@jaskron/shared';
import type { Column } from '@/components/admin/ListView';
import { StatusBadge } from '@/components/admin/StatusBadge';
import type { AdminOrder } from '@/lib/admin-api';

const METHODS: Record<string, string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  wallet: 'Wallet',
  emi: 'EMI',
};

/** `withIds` adds the Razorpay ids, for looking an order up there. */
export function orderColumns({
  withLearner,
  withIds,
}: {
  withLearner: boolean;
  withIds: boolean;
}): Column<AdminOrder>[] {
  const learner: Column<AdminOrder> = {
    header: 'Student',
    cell: (o) => (
      <Link
        href={`/admin/students/${o.learner.id}`}
        className="font-semibold text-[var(--text-heading)] hover:underline"
      >
        {o.learner.fullName}
      </Link>
    ),
  };
  return [
    { header: 'Date', nowrap: true, cell: (o) => formatIstDateTime(o.createdAt) },
    ...(withLearner ? [learner] : []),
    {
      header: 'Bought',
      cell: (o) => (
        <>
          <span className="block text-[var(--text-heading)]">{o.items.join(', ')}</span>
          {withIds &&
            [o.razorpayOrderId, ...o.payments.map((p) => p.razorpayPaymentId)].map((id) => (
              <span key={id} className="block font-mono text-xs text-[var(--text-muted)]">
                {id}
              </span>
            ))}
        </>
      ),
    },
    {
      header: 'Amount',
      right: true,
      cell: (o) => {
        const method = o.payments[0]?.method;
        return (
          <>
            <span className="block font-medium text-[var(--text-heading)]">
              {formatInrFromPaise(o.totalPaise)}
            </span>
            {method && <span className="block text-xs">{METHODS[method] ?? method}</span>}
          </>
        );
      },
    },
    {
      header: 'Status',
      cell: (o) => (
        <>
          <StatusBadge kind="order" status={o.status} />
          {o.payments.length > 1 && (
            <span className="mt-1 block text-xs font-semibold text-[#B91C1C]">
              Paid {o.payments.length} times
            </span>
          )}
        </>
      ),
    },
  ];
}
