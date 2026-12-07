'use client';

import * as React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ADMIN_PAYMENTS } from '@/lib/mock-admin';
import { formatInrFromPaise } from '@jaskron/shared';

const WEBHOOK_LOGS = [
  { id: 'evt_9821', event: 'payment.captured', orderId: 'JSK-ORD-2026-0142', status: 'processed', time: '18 Nov 2026, 14:22 IST' },
  { id: 'evt_9818', event: 'order.paid', orderId: 'JSK-ORD-2026-0141', status: 'processed', time: '17 Nov 2026, 19:05 IST' },
  { id: 'evt_9811', event: 'payment.failed', orderId: 'JSK-ORD-2026-0140', status: 'processed', time: '16 Nov 2026, 11:48 IST' },
];

export default function AdminPaymentsPage() {
  const [tab, setTab] = React.useState<'payments' | 'webhooks'>('payments');
  const [refundedIds, setRefundedIds] = React.useState<string[]>([]);

  return (
    <DashboardShell
      title="Payments"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
            Payments &amp; Webhooks
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Monitor Razorpay transactions, initiate refunds, and inspect signature-verified webhook events.
          </p>
        </div>

        <div className="flex border-b border-[var(--border-subtle)]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'payments'}
            onClick={() => setTab('payments')}
            className={[
              'h-11 px-4 text-sm',
              tab === 'payments'
                ? 'border-b-2 border-[var(--orange-600)] font-semibold text-[var(--text-heading)]'
                : 'text-[var(--text-secondary)]',
            ].join(' ')}
          >
            Transactions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'webhooks'}
            onClick={() => setTab('webhooks')}
            className={[
              'h-11 px-4 text-sm',
              tab === 'webhooks'
                ? 'border-b-2 border-[var(--orange-600)] font-semibold text-[var(--text-heading)]'
                : 'text-[var(--text-secondary)]',
            ].join(' ')}
          >
            Webhook Event Log
          </button>
        </div>

        {tab === 'payments' ? (
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Order / Razorpay ID</th>
                    <th className="px-5 py-3">Learner</th>
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {ADMIN_PAYMENTS.map((p) => {
                    const isRefunded = refundedIds.includes(p.id);
                    const statusLabel = isRefunded ? 'refunded' : p.status;
                    return (
                      <tr key={p.id} className="hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-xs font-semibold text-[var(--text-heading)]">
                            {p.id}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--text-muted)]">
                            {p.razorpayPaymentId}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-[var(--text-body)]">{p.learner}</td>
                        <td className="px-5 py-3.5 text-[var(--text-secondary)]">{p.item}</td>
                        <td className="px-5 py-3.5 text-[var(--text-secondary)]">{p.method}</td>
                        <td className="px-5 py-3.5 text-right font-medium tabular-nums text-[var(--text-heading)]">
                          {formatInrFromPaise(p.amountPaise)}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge
                            variant={
                              statusLabel === 'captured'
                                ? 'success'
                                : statusLabel === 'refunded'
                                  ? 'neutral'
                                  : 'danger'
                            }
                            className="capitalize"
                          >
                            {statusLabel}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {p.status === 'captured' && !isRefunded ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setRefundedIds((prev) => [...prev, p.id])}
                            >
                              Refund
                            </Button>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Event ID</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Processed At</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {WEBHOOK_LOGS.map((evt) => (
                    <tr key={evt.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-heading)]">
                        {evt.id}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-secondary)]">
                        {evt.event}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-secondary)]">
                        {evt.orderId}
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)]">{evt.time}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant="success" className="capitalize">
                          {evt.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
