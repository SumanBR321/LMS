'use client';

import * as React from 'react';
import Link from 'next/link';
import { Users, BookOpen, Layers, IndianRupee } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card, StatTile } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  EnrollmentsLineChart,
  CoursePerformanceDonut,
} from '@/components/charts/SimpleCharts';
import {
  ADMIN_METRICS,
  ADMIN_PAYMENTS,
  COURSE_PERFORMANCE,
  ENROLLMENTS_TREND,
} from '@/lib/mock-admin';
import { formatInrFromPaise } from '@jaskron/shared';

export default function AdminDashboardPage() {
  const [range, setRange] = React.useState('30d');

  return (
    <DashboardShell
      title="Admin Dashboard"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[28px] leading-9 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
              Overview
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Perform overview and key platform metrics.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="admin-range" className="sr-only">
              Date range
            </label>
            <select
              id="admin-range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
            </select>
            <Link href="/admin/courses/new">
              <Button variant="primary" size="md">
                New Course
              </Button>
            </Link>
          </div>
        </div>

        {/* 4 stat tiles */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Total Learners"
            value={ADMIN_METRICS.totalLearners.toLocaleString('en-IN')}
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Total Courses"
            value={ADMIN_METRICS.totalCourses}
            icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Bundles"
            value={ADMIN_METRICS.totalBundles}
            icon={<Layers className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Total Revenue"
            value={formatInrFromPaise(ADMIN_METRICS.totalRevenuePaise)}
            icon={<IndianRupee className="h-5 w-5" aria-hidden="true" />}
          />
        </div>

        {/* Charts row */}
        <div className="grid gap-6 lg:grid-cols-2">
          <EnrollmentsLineChart data={ENROLLMENTS_TREND} />
          <CoursePerformanceDonut data={COURSE_PERFORMANCE} />
        </div>

        {/* Recent payments */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <h3 className="text-base font-semibold text-[var(--text-heading)]">Recent Payments</h3>
            <Link
              href="/admin/payments"
              className="text-xs font-semibold text-[var(--text-link)] hover:underline"
            >
              View all payments
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {ADMIN_PAYMENTS.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3 font-mono text-xs text-[var(--text-heading)]">{p.id}</td>
                    <td className="px-5 py-3 text-[var(--text-body)]">{p.learner}</td>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">{p.item}</td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums text-[var(--text-heading)]">
                      {formatInrFromPaise(p.amountPaise)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={p.status === 'captured' ? 'success' : 'danger'} className="capitalize">
                        {p.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
