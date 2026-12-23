'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, BookOpen, IndianRupee, Layers, Users } from 'lucide-react';
import { formatInrFromPaise } from '@jaskron/shared';
import { DataTable } from '@/components/admin/ListView';
import { orderColumns } from '@/components/admin/OrderTable';
import { PageHeader } from '@/components/admin/PageHeader';
import { CoursePerformanceDonut, TrendChart } from '@/components/charts/SimpleCharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { Card, StatTile } from '@/components/ui/Card';
import type { AdminDashboard } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { dayLabel, plural } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';

const orders = orderColumns({ withLearner: true, withIds: false });

/** Something an administrator should look at, with a link to it. */
function Attention({
  href,
  urgent = false,
  children,
}: {
  href: string;
  urgent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className={[
        'flex flex-wrap items-center gap-2.5 rounded-[var(--radius-md)] border px-4 py-3 text-sm',
        urgent
          ? 'border-[#FECACA] bg-[#FFF1F2] text-[#7F1D1D]'
          : 'border-[#FDE68A] bg-[#FEF9C3] text-[#854D0E]',
      ].join(' ')}
    >
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
      <Link href={href} className="font-semibold underline">
        Review
      </Link>
    </div>
  );
}

function Overview({ data }: { data: AdminDashboard }) {
  const { totals, period } = data;
  const recently = `in the last ${data.days} days`;
  return (
    <>
      {data.paymentsToReview > 0 && (
        <Attention href="/admin/payments/events" urgent>
          {plural(data.paymentsToReview, 'payment message')} could not be applied and
          {data.paymentsToReview === 1 ? ' needs' : ' need'} a look.
        </Attention>
      )}
      {data.deletionRequests > 0 && (
        <Attention href="/admin/students?status=leaving">
          {plural(data.deletionRequests, 'student')} asked for their account to be deleted.
        </Attention>
      )}
      {data.submissionsToGrade > 0 && (
        <Attention href="/admin/assignments">
          {plural(data.submissionsToGrade, 'assignment')} waiting to be graded.
        </Attention>
      )}
      {data.newMessages > 0 && (
        <Attention href="/admin/messages">
          {plural(data.newMessages, 'contact message')} waiting for an answer.
        </Attention>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total Learners"
          value={totals.learners.toLocaleString('en-IN')}
          caption={`${period.newLearners.toLocaleString('en-IN')} new ${recently}`}
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Published Courses"
          value={totals.courses}
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Published Bundles"
          value={totals.bundles}
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Total Revenue"
          value={formatInrFromPaise(totals.revenuePaise)}
          caption={`${formatInrFromPaise(period.revenuePaise)} ${recently}`}
          icon={<IndianRupee className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <TrendChart
          title="Enrollments Trend"
          valueName="Enrollments"
          empty="Nobody joined a course in this period."
          data={data.enrollmentsPerDay.map((d) => ({ label: dayLabel(d.day), value: d.count }))}
        />
        <CoursePerformanceDonut data={data.enrollmentsPerCourse} />
      </div>

      <Card flush className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h3 className="text-base font-semibold text-[var(--text-heading)]">Recent Payments</h3>
          <Link
            href="/admin/payments"
            className="text-xs font-semibold text-[var(--text-link)] hover:underline"
          >
            View all payments
          </Link>
        </div>
        {data.recentOrders.length === 0 ? (
          <p className="px-5 py-4 text-sm text-[var(--text-secondary)]">No payments yet.</p>
        ) : (
          <DataTable columns={orders} rows={data.recentOrders} />
        )}
      </Card>
    </>
  );
}

export default function AdminDashboardPage() {
  const [days, setDays] = React.useState('30');
  const { data, error, reload } = useApi<AdminDashboard>(`/admin/dashboard?days=${days}`);

  return (
    <DashboardShell title="Admin Dashboard" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description="Learners, enrollments and revenue at a glance."
          action={
            <select
              aria-label="Period"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          }
        />
        {data ? <Overview data={data} /> : <LoadState error={error} onRetry={reload} />}
      </div>
    </DashboardShell>
  );
}
