'use client';

import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { ListView, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import type { AdminSubmissionRow } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useList } from '@/lib/use-list';

const columns: Column<AdminSubmissionRow>[] = [
  {
    header: 'Student',
    cell: (s) => (
      <>
        <span className="block font-semibold text-[var(--text-heading)]">{s.learner.fullName}</span>
        <span className="block text-xs">{s.learner.email}</span>
      </>
    ),
  },
  {
    header: 'Assignment',
    cell: (s) => (
      <>
        <span className="block text-[var(--text-heading)]">{s.title}</span>
        <span className="block text-xs">{s.courseTitle}</span>
      </>
    ),
  },
  {
    header: 'Handed in',
    nowrap: true,
    cell: (s) => (
      <>
        <span className="block">{formatIstDateTime(s.submittedAt)}</span>
        {s.late && <span className="block text-xs font-semibold text-[#B91C1C]">Late</span>}
      </>
    ),
  },
  {
    header: 'Status',
    nowrap: true,
    cell: (s) => (
      <>
        <StatusBadge kind="submission" status={s.status} />
        {s.score !== null && (
          <span className="mt-1 block text-xs">
            {s.score} of {s.maxScore}
          </span>
        )}
      </>
    ),
  },
  {
    header: 'Actions',
    right: true,
    cell: (s) => (
      <Link
        href={`/admin/assignments/${s.id}`}
        aria-label={`${s.status === 'waiting' ? 'Grade' : 'Open'} ${s.title} of ${s.learner.fullName}`}
      >
        <Button variant="secondary" size="sm">
          {s.status === 'waiting' ? 'Grade' : 'Open'}
        </Button>
      </Link>
    ),
  },
];

export default function AdminAssignmentsPage() {
  const list = useList<AdminSubmissionRow>('/admin/submissions', 'submissions', {
    status: 'waiting',
  });
  return (
    <DashboardShell title="Assignments" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Assignments"
          description="Work that students handed in. Write the tasks themselves in the course, under Curriculum."
        />
        <ListView
          list={list}
          columns={columns}
          search="Search student or assignment"
          filters={[
            { name: 'status', label: 'Filter by status', options: statusOptions('submission') },
          ]}
          empty={{
            icon: <ClipboardList className="h-8 w-8" aria-hidden="true" />,
            title: 'Nothing handed in yet',
            description: 'Work appears here when students hand it in.',
          }}
        />
      </div>
    </DashboardShell>
  );
}
