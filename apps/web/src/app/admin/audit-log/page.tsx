'use client';

import { ShieldAlert } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { ListView, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { DashboardShell } from '@/components/layout/DashboardShell';
import type { AuditEntry } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { auditAction, auditDetails } from '@/lib/audit-format';
import { useList } from '@/lib/use-list';

const columns: Column<AuditEntry>[] = [
  {
    header: 'Time and IP address',
    nowrap: true,
    cell: (l) => (
      <>
        <span className="block">{formatIstDateTime(l.createdAt)}</span>
        <span className="block font-mono text-xs text-[var(--text-muted)]">{l.ip}</span>
      </>
    ),
  },
  {
    header: 'Administrator',
    cell: (l) => (
      <>
        <span className="block text-[var(--text-heading)]">{l.actor?.fullName ?? 'The server'}</span>
        <span className="block text-xs text-[var(--text-muted)]">{l.actor?.email}</span>
      </>
    ),
  },
  {
    header: 'Change',
    cell: (l) => (
      <>
        <span className="block font-semibold text-[var(--text-heading)]">
          {auditAction(l.action)}
        </span>
        <span className="block">{l.target}</span>
      </>
    ),
  },
  {
    header: 'Details',
    cell: (l) =>
      auditDetails(l.metadata).map((line) => (
        <span key={line} className="block break-words">
          {line}
        </span>
      )),
  },
];

export default function AdminAuditLogPage() {
  const list = useList<AuditEntry>('/admin/audit-log', 'logs');
  return (
    <DashboardShell title="Audit Log" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Audit Log"
          description="Every change an administrator makes. Entries cannot be edited or deleted here."
        />
        <ListView
          list={list}
          columns={columns}
          filters={[
            {
              name: 'area',
              label: 'Filter by area',
              options: [
                ['', 'All areas'],
                ['students', 'Accounts'],
                ['enrollments', 'Enrollments'],
                ['courses', 'Courses'],
                ['submissions', 'Graded assignments'],
                ['bundles', 'Bundles'],
                ['coupons', 'Coupons'],
                ['payments', 'Payments'],
                ['sessions', 'Live sessions'],
                ['announcements', 'Announcements'],
                ['messages', 'Messages'],
                ['settings', 'Settings'],
              ],
            },
          ]}
          empty={{
            icon: <ShieldAlert className="h-8 w-8" aria-hidden="true" />,
            title: 'Nothing recorded yet',
            description: 'Changes appear here as soon as an administrator makes one.',
          }}
        />
      </div>
    </DashboardShell>
  );
}
