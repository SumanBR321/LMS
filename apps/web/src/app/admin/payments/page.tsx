'use client';

import { CreditCard } from 'lucide-react';
import { ListView } from '@/components/admin/ListView';
import { orderColumns } from '@/components/admin/OrderTable';
import { PageHeader } from '@/components/admin/PageHeader';
import { PaymentTabs } from '@/components/admin/PaymentTabs';
import { statusOptions } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import type { AdminOrder } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useList } from '@/lib/use-list';

const columns = orderColumns({ withLearner: true, withIds: true });

export default function AdminPaymentsPage() {
  const list = useList<AdminOrder>('/admin/payments', 'orders');
  return (
    <DashboardShell title="Payments" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Payments"
          description="Refunds are made in the Razorpay dashboard. Afterwards, remove the student's access under Enrollments."
        />
        <PaymentTabs />
        <ListView
          list={list}
          columns={columns}
          search="Search student, order no. or Razorpay ID"
          filters={[{ name: 'status', label: 'Filter by status', options: statusOptions('order') }]}
          empty={{
            icon: <CreditCard className="h-8 w-8" aria-hidden="true" />,
            title: 'No orders yet',
            description: 'Orders appear here when someone checks out.',
          }}
        />
      </div>
    </DashboardShell>
  );
}
