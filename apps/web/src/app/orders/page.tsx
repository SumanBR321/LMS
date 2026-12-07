import Link from 'next/link';
import { Download } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatInrFromPaise } from '@jaskron/shared';

interface OrderRecord {
  id: string;
  date: string;
  item: string;
  amountPaise: number;
  status: 'paid' | 'pending' | 'failed' | 'refunded';
}

const ORDERS: OrderRecord[] = [
  {
    id: 'JSK-ORD-2026-0142',
    date: '18 Nov 2026',
    item: 'Cybersecurity & Ethical Hacking',
    amountPaise: 499900,
    status: 'paid',
  },
  {
    id: 'JSK-ORD-2026-0118',
    date: '02 Oct 2026',
    item: 'AI & Data Analytics Complete Bundle',
    amountPaise: 599900,
    status: 'paid',
  },
  {
    id: 'JSK-ORD-2026-0095',
    date: '14 Sep 2026',
    item: 'Data Analyst & Power BI',
    amountPaise: 349900,
    status: 'failed',
  },
];

const statusVariant: Record<OrderRecord['status'], BadgeVariant> = {
  paid: 'success',
  pending: 'warning',
  failed: 'danger',
  refunded: 'neutral',
};

export default function OrdersPage() {
  return (
    <DashboardShell title="Orders & Receipts" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">My Orders</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              View payment status and download receipts for your purchases.
            </p>
          </div>
          <Link href="/courses">
            <Button variant="secondary" size="md">
              Browse courses
            </Button>
          </Link>
        </div>

        {/* Desktop table */}
        <Card className="hidden overflow-hidden p-0 md:block">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Order no.</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {ORDERS.map((order) => (
                  <tr key={order.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-mono text-[13px] text-[var(--text-heading)]">
                      {order.id}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{order.date}</td>
                    <td className="px-5 py-3.5 font-medium text-[var(--text-heading)]">
                      {order.item}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium tabular-nums text-[var(--text-heading)]">
                      {formatInrFromPaise(order.amountPaise)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={statusVariant[order.status]} className="capitalize">
                        {order.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {order.status === 'paid' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={<Download className="h-3.5 w-3.5" />}
                        >
                          Receipt
                        </Button>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Mobile stacked cards */}
        <div className="space-y-3 md:hidden">
          {ORDERS.map((order) => (
            <Card key={order.id} compact>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[var(--text-muted)]">{order.id}</p>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-heading)]">
                    {order.item}
                  </p>
                </div>
                <Badge variant={statusVariant[order.status]} className="capitalize">
                  {order.status}
                </Badge>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-sm">
                <span className="text-xs text-[var(--text-secondary)]">{order.date}</span>
                <span className="font-semibold tabular-nums text-[var(--text-heading)]">
                  {formatInrFromPaise(order.amountPaise)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
