'use client';

import * as React from 'react';
import { GraduationCap, Plus } from 'lucide-react';
import {
  enrollmentColumns,
  EnrollmentDialog,
  GrantDialog,
  SOURCES,
  type EnrollmentAction,
} from '@/components/admin/EnrollmentTable';
import { ListView } from '@/components/admin/ListView';
import { Notice, PageHeader } from '@/components/admin/PageHeader';
import { statusOptions } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import type { AdminEnrollment } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useList } from '@/lib/use-list';

export default function AdminEnrollmentsPage() {
  const list = useList<AdminEnrollment>('/admin/enrollments', 'enrollments');
  const [dialog, setDialog] = React.useState<'grant' | EnrollmentAction | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const open = (next: 'grant' | EnrollmentAction) => {
    setNotice(null);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const done = (message: string) => {
    setDialog(null);
    setNotice(message);
    list.reload();
  };

  return (
    <DashboardShell title="Enrollments" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Enrollments"
          description="See who can open which course, and give or remove access."
          action={
            <Button
              variant="primary"
              size="md"
              leadingIcon={<Plus className="h-4 w-4" />}
              onClick={() => open('grant')}
            >
              Give Access
            </Button>
          }
        />
        {notice && <Notice>{notice}</Notice>}
        <ListView
          list={list}
          columns={enrollmentColumns(open, { withLearner: true })}
          search="Search student or course"
          filters={[
            { name: 'status', label: 'Filter by status', options: statusOptions('enrollment') },
            {
              name: 'source',
              label: 'Filter by how they joined',
              options: [['', 'Joined any way'], ...Object.entries(SOURCES)],
            },
          ]}
          empty={{
            icon: <GraduationCap className="h-8 w-8" aria-hidden="true" />,
            title: 'No enrollments yet',
            description: 'They appear here when someone buys or joins a course.',
          }}
        />
      </div>
      {dialog === 'grant' && <GrantDialog onClose={close} onDone={done} />}
      {dialog && dialog !== 'grant' && (
        <EnrollmentDialog action={dialog} onClose={close} onDone={done} />
      )}
    </DashboardShell>
  );
}
