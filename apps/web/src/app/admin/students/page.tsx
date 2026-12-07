'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ADMIN_STUDENTS } from '@/lib/mock-admin';

export default function AdminStudentsPage() {
  const [query, setQuery] = React.useState('');
  const [students, setStudents] = React.useState(ADMIN_STUDENTS);

  const toggleStatus = (id: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === 'active' ? ('suspended' as const) : ('active' as const) }
          : s,
      ),
    );
  };

  const filtered = students.filter(
    (s) =>
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.email.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <DashboardShell
      title="Students"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Student Management</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            View registered learners, track average progress, and activate or suspend account access.
          </p>
        </div>

        <Card compact>
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search students"
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-3 pl-9 text-sm text-[var(--text-heading)] focus:border-[var(--orange-600)] focus:outline-none"
            />
          </div>
        </Card>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Courses</th>
                  <th className="px-5 py-3 text-right">Avg Progress</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((student) => (
                  <tr key={student.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[var(--text-heading)]">{student.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{student.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{student.joinedAt}</td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-[var(--text-heading)]">
                      {student.enrollments}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-[var(--text-heading)]">
                      {student.avgProgressPct}%
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={student.status === 'active' ? 'success' : 'danger'} className="capitalize">
                        {student.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant={student.status === 'active' ? 'destructive' : 'secondary'}
                        size="sm"
                        onClick={() => toggleStatus(student.id)}
                      >
                        {student.status === 'active' ? 'Suspend' : 'Activate'}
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
