'use client';

import { Inbox } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { ListView, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { PaymentTabs } from '@/components/admin/PaymentTabs';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import type { PaymentEvent } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useList } from '@/lib/use-list';

const mono = 'font-mono text-xs';

const columns: Column<PaymentEvent>[] = [
  {
    header: 'Received',
    nowrap: true,
    cell: (e) => formatIstDateTime(e.createdAt),
  },
  { header: 'Type', cell: (e) => <span className={mono}>{e.eventType}</span> },
  {
    header: 'Result',
    cell: (e) => (
      <>
        <StatusBadge kind="event" status={e.status} />
        {e.error && <span className="mt-1 block text-[var(--text-heading)]">{e.error}</span>}
      </>
    ),
  },
  { header: 'Payment', cell: (e) => <span className={mono}>{e.razorpayPaymentId}</span> },
  { header: 'Order', cell: (e) => <span className={mono}>{e.razorpayOrderId}</span> },
];

export default function AdminPaymentEventsPage() {
  const list = useList<PaymentEvent>('/admin/payments/events', 'events');
  return (
    <DashboardShell title="Payments" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Payments"
          description="Razorpay confirms each payment with a message. One that needs review was not applied, so it gave nobody access. Look the payment up in the Razorpay dashboard."
        />
        <PaymentTabs />
        <ListView
          list={list}
          columns={columns}
          filters={[{ name: 'status', label: 'Filter by result', options: statusOptions('event') }]}
          empty={{
            icon: <Inbox className="h-8 w-8" aria-hidden="true" />,
            title: 'No messages yet',
            description: 'They appear here when Razorpay reports a payment.',
          }}
        />
      </div>
    </DashboardShell>
  );
}
