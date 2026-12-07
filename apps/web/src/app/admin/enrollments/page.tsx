'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface EnrollmentRow {
  id: string;
  learner: string;
  course: string;
  source: 'purchase' | 'bundle' | 'admin_grant';
  status: 'active' | 'revoked' | 'completed';
  enrolledAt: string;
}

const INITIAL_ENROLLMENTS: EnrollmentRow[] = [
  {
    id: 'enr-1',
    learner: 'Jeethendra Reddy',
    course: 'Cybersecurity & Ethical Hacking',
    source: 'purchase',
    status: 'active',
    enrolledAt: '18 Nov 2026',
  },
  {
    id: 'enr-2',
    learner: 'Amina Farooq',
    course: 'AI & Machine Learning Fundamentals',
    source: 'bundle',
    status: 'completed',
    enrolledAt: '02 Oct 2026',
  },
  {
    id: 'enr-3',
    learner: 'Rohan Kulkarni',
    course: 'Data Analyst & Power BI',
    source: 'admin_grant',
    status: 'active',
    enrolledAt: '05 Nov 2026',
  },
];

const statusVariant: Record<EnrollmentRow['status'], BadgeVariant> = {
  active: 'success',
  completed: 'info',
  revoked: 'danger',
};

export default function AdminEnrollmentsPage() {
  const [rows, setRows] = React.useState(INITIAL_ENROLLMENTS);

  const toggleRevoke = (id: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: r.status === 'revoked' ? 'active' : 'revoked' } : r,
      ),
    );
  };

  return (
    <DashboardShell
      title="Enrollments"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Enrollments</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Monitor active enrollments and grant or revoke manual course access (audited).
            </p>
          </div>
          <Button variant="primary" size="md" leadingIcon={<Plus className="h-4 w-4" />}>
            Grant Access
          </Button>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3">Enrolled</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-medium text-[var(--text-heading)]">
                      {row.learner}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-body)]">{row.course}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-secondary)]">
                      {row.source}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{row.enrolledAt}</td>
                    <td className="px-5 py-3.5">
                      <Badge variant={statusVariant[row.status]} className="capitalize">
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant={row.status === 'revoked' ? 'secondary' : 'destructive'}
                        size="sm"
                        onClick={() => toggleRevoke(row.id)}
                      >
                        {row.status === 'revoked' ? 'Restore' : 'Revoke'}
                      </Button>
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
