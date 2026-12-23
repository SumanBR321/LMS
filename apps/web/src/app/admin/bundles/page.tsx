'use client';

import Link from 'next/link';
import { Layers, Plus } from 'lucide-react';
import { ListView, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import type { AdminBundleRow } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useList } from '@/lib/use-list';
import { formatInrFromPaise } from '@jaskron/shared';

const columns: Column<AdminBundleRow>[] = [
  {
    header: 'Bundle',
    cell: (b) => <span className="font-semibold text-[var(--text-heading)]">{b.title}</span>,
  },
  {
    header: 'Courses',
    cell: (b) =>
      b.unpublishedCount > 0 ? `${b.courseCount} (${b.unpublishedCount} not published)` : b.courseCount,
  },
  { header: 'Price', right: true, cell: (b) => formatInrFromPaise(b.pricePaise) },
  { header: 'Sold', right: true, cell: (b) => b.soldCount },
  { header: 'Status', cell: (b) => <StatusBadge kind="course" status={b.status} /> },
  {
    header: 'Actions',
    right: true,
    cell: (b) => (
      <Link href={`/admin/bundles/${b.id}`} aria-label={`Edit ${b.title}`}>
        <Button variant="secondary" size="sm">
          Edit
        </Button>
      </Link>
    ),
  },
];

export default function AdminBundlesPage() {
  const list = useList<AdminBundleRow>('/admin/bundles', 'bundles');
  return (
    <DashboardShell title="Bundles" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Bundle Management"
          description="Sell several courses together at one price. Changes reach the website within five minutes."
          action={
            <Link href="/admin/bundles/new">
              <Button variant="primary" size="md" leadingIcon={<Plus className="h-4 w-4" />}>
                Create Bundle
              </Button>
            </Link>
          }
        />
        <ListView
          list={list}
          columns={columns}
          search="Search bundles"
          filters={[{ name: 'status', label: 'Filter by status', options: statusOptions('course') }]}
          empty={{
            icon: <Layers className="h-8 w-8" aria-hidden="true" />,
            title: 'No bundles yet',
            description: 'A bundle needs at least two published courses.',
          }}
        />
      </div>
    </DashboardShell>
  );
}
