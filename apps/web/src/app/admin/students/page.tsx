'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Users } from 'lucide-react';
import { ListView, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import type { AdminStudentRow } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { formatDate } from '@/lib/catalog-format';
import { useList } from '@/lib/use-list';

const columns: Column<AdminStudentRow>[] = [
  {
    header: 'Student',
    cell: (s) => (
      <>
        <span className="block font-semibold text-[var(--text-heading)]">{s.fullName}</span>
        <span className="block text-xs text-[var(--text-muted)]">{s.email}</span>
      </>
    ),
  },
  { header: 'Registered', nowrap: true, cell: (s) => formatDate(s.createdAt) },
  { header: 'Last login', nowrap: true, cell: (s) => (s.lastLoginAt ? formatDate(s.lastLoginAt) : 'Never') },
  { header: 'Courses', right: true, cell: (s) => s.courseCount },
  {
    header: 'Status',
    cell: (s) => (
      <>
        <StatusBadge kind="student" status={s.status} />
        {s.deletionRequestedAt && (
          <span className="mt-1 block text-xs font-semibold text-[#854D0E]">Asked to be deleted</span>
        )}
      </>
    ),
  },
  {
    header: 'Actions',
    right: true,
    cell: (s) => (
      <Link href={`/admin/students/${s.id}`} aria-label={`Open ${s.fullName}`}>
        <Button variant="secondary" size="sm">
          Open
        </Button>
      </Link>
    ),
  },
];

function StudentList() {
  // The dashboard links here with a filter already chosen.
  const status = useSearchParams().get('status') === 'leaving' ? 'leaving' : '';
  const list = useList<AdminStudentRow>('/admin/students', 'students', { status });
  return (
    <ListView
      list={list}
      columns={columns}
      search="Search name, email or phone"
      filters={[
        {
          name: 'status',
          label: 'Filter by status',
          options: [...statusOptions('student'), ['leaving', 'Asked to be deleted']],
        },
      ]}
      empty={{
        icon: <Users className="h-8 w-8" aria-hidden="true" />,
        title: 'No students yet',
        description: 'People appear here when they register on the website.',
      }}
    />
  );
}

export default function AdminStudentsPage() {
  return (
    <DashboardShell title="Students" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Student Management"
          description="Open a student to see their courses and payments, or to suspend their account."
        />
        <Suspense fallback={<LoadState error={null} onRetry={() => undefined} />}>
          <StudentList />
        </Suspense>
      </div>
    </DashboardShell>
  );
}
