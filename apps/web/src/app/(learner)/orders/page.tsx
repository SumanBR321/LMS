'use client';

import Link from 'next/link';
import { Receipt } from 'lucide-react';
import { formatInrFromPaise, formatOrderNumber } from '@jaskron/shared';
import { DataTable, Pages, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { formatDate } from '@/lib/catalog-format';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { hasReceipt, type MyOrder } from '@/lib/orders-api';
import { useList } from '@/lib/use-list';

const itemNames = (order: MyOrder) => order.items.map((i) => i.title).join(', ');

function ReceiptLink({ order }: { order: MyOrder }) {
  return (
    <Link href={`/orders/${order.id}`} aria-label={`Receipt for ${formatOrderNumber(order.number)}`}>
      <Button variant="secondary" size="sm">
        Receipt
      </Button>
    </Link>
  );
}

const columns: Column<MyOrder>[] = [
  {
    header: 'Order no.',
    nowrap: true,
    cell: (o) => (
      <span className="font-mono text-[13px] text-[var(--text-heading)]">
        {formatOrderNumber(o.number)}
      </span>
    ),
  },
  { header: 'Date', nowrap: true, cell: (o) => formatDate(o.createdAt) },
  {
    header: 'Item',
    cell: (o) => <span className="font-medium text-[var(--text-heading)]">{itemNames(o)}</span>,
  },
  {
    header: 'Amount',
    right: true,
    cell: (o) => (
      <span className="font-medium text-[var(--text-heading)]">{formatInrFromPaise(o.totalPaise)}</span>
    ),
  },
  { header: 'Status', cell: (o) => <StatusBadge kind="order" status={o.status} /> },
  { header: 'Receipt', right: true, cell: (o) => hasReceipt(o) && <ReceiptLink order={o} /> },
];

export default function OrdersPage() {
  const list = useList<MyOrder>('/orders', 'orders');
  const { rows } = list;
  const browse = (
    <Link href="/courses">
      <Button variant="secondary" size="md">
        Browse courses
      </Button>
    </Link>
  );

  return (
    <DashboardShell title="Orders" navItems={LEARNER_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="My Orders"
          description="See what you bought, and open or print your receipts."
          action={rows && rows.length > 0 ? browse : undefined}
        />
        {!rows ? (
          <LoadState error={list.error} onRetry={list.reload} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-8 w-8" aria-hidden="true" />}
            title="No orders yet"
            description="Courses and bundles you buy appear here with their receipts."
            action={browse}
          />
        ) : (
          <>
            <Card flush className="hidden overflow-hidden md:block">
              <DataTable columns={columns} rows={rows} />
            </Card>
            <ul className="space-y-3 md:hidden">
              {rows.map((order) => (
                <li key={order.id}>
                  <Card compact>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          {formatOrderNumber(order.number)}
                        </p>
                        <p className="mt-1 text-sm font-semibold break-words text-[var(--text-heading)]">
                          {itemNames(order)}
                        </p>
                      </div>
                      <StatusBadge kind="order" status={order.status} />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-sm">
                      <div>
                        <p className="font-semibold tabular-nums text-[var(--text-heading)]">
                          {formatInrFromPaise(order.totalPaise)}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {formatDate(order.createdAt)}
                        </p>
                      </div>
                      {hasReceipt(order) && <ReceiptLink order={order} />}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </>
        )}
        <Pages list={list} />
      </div>
    </DashboardShell>
  );
}
