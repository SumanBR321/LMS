'use client';

import { Download, IndianRupee, Users, Award } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card, StatTile } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ADMIN_COURSES, ADMIN_METRICS } from '@/lib/mock-admin';
import { formatInrFromPaise } from '@jaskron/shared';

/** Neutralize CSV formula injection (SECURITY-RULES.md Part F-10). */
function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminReportsPage() {
  const handleExportCsv = () => {
    const header = ['Course', 'Category', 'Enrollments', 'Revenue (INR)', 'Status'];
    const rows = ADMIN_COURSES.map((c) => [
      escapeCsvCell(c.title),
      escapeCsvCell(c.category),
      escapeCsvCell(c.enrollments),
      escapeCsvCell(Math.round((c.enrollments * c.pricePaise) / 100)),
      escapeCsvCell(c.status),
    ]);
    const csv = [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jaskron-course-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardShell
      title="Reports & Analytics"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
              Reports &amp; Analytics
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Revenue, enrollments, and course completion metrics with safe CSV export.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leadingIcon={<Download className="h-4 w-4" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile
            label="Total Revenue"
            value={formatInrFromPaise(ADMIN_METRICS.totalRevenuePaise)}
            icon={<IndianRupee className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Active Enrollments"
            value={923}
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Avg Completion Rate"
            value="68%"
            icon={<Award className="h-5 w-5" aria-hidden="true" />}
          />
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">Enrollments</th>
                  <th className="px-5 py-3 text-right">Estimated Gross</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {ADMIN_COURSES.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-semibold text-[var(--text-heading)]">
                      {c.title}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{c.category}</td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-[var(--text-heading)]">
                      {c.enrollments}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium tabular-nums text-[var(--text-heading)]">
                      {formatInrFromPaise(c.enrollments * c.pricePaise)}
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
