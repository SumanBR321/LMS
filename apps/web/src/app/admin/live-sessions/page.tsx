'use client';

import * as React from 'react';
import { Plus, Radio } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { ListView, type Column } from '@/components/admin/ListView';
import { Notice, PageHeader } from '@/components/admin/PageHeader';
import { SessionDialog } from '@/components/admin/SessionDialog';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { FormAlert } from '@/components/auth/FormAlert';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Feedback';
import { adminErrorMessage, cancelSession, type AdminLiveSession } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useList } from '@/lib/use-list';

type Dialog = { kind: 'new' } | { kind: 'edit' | 'cancel'; session: AdminLiveSession } | null;

const columns = (open: (dialog: Dialog) => void): Column<AdminLiveSession>[] => [
  {
    header: 'Session',
    cell: (s) => (
      <>
        <span className="block font-semibold break-words text-[var(--text-heading)]">{s.title}</span>
        <span className="block text-xs">{s.courseTitle}</span>
      </>
    ),
  },
  {
    header: 'When',
    nowrap: true,
    cell: (s) => (
      <>
        <span className="block">{formatIstDateTime(s.startsAt)}</span>
        <span className="block text-xs">{s.durationMin} minutes</span>
      </>
    ),
  },
  { header: 'Students', right: true, cell: (s) => s.learnerCount },
  { header: 'Status', cell: (s) => <StatusBadge kind="session" status={s.status} /> },
  {
    header: 'Actions',
    right: true,
    cell: (session) =>
      session.status === 'upcoming' && (
        <span className="inline-flex flex-col gap-2 xl:flex-row">
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Edit ${session.title}`}
            onClick={() => open({ kind: 'edit', session })}
          >
            Edit
          </Button>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Cancel ${session.title}`}
            onClick={() => open({ kind: 'cancel', session })}
          >
            Cancel
          </Button>
        </span>
      ),
  },
];

export default function AdminLiveSessionsPage() {
  const list = useList<AdminLiveSession>('/admin/live-sessions', 'sessions');
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [cancelling, setCancelling] = React.useState(false);

  const open = (next: Dialog) => {
    setNotice(null);
    setProblem(null);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const done = (message: string) => {
    close();
    setNotice(message);
    list.reload();
  };
  const cancel = async (session: AdminLiveSession) => {
    setCancelling(true);
    try {
      await cancelSession(session.id);
      done(`"${session.title}" is cancelled.`);
    } catch (err) {
      setProblem(adminErrorMessage(err));
      close();
    } finally {
      setCancelling(false);
    }
  };

  return (
    <DashboardShell title="Live Sessions" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Live Sessions"
          description="Meetings for the students of a course. Create the meeting in Google Meet, Zoom or Teams, then add its link here."
          action={
            <Button
              variant="primary"
              size="md"
              leadingIcon={<Plus className="h-4 w-4" />}
              onClick={() => open({ kind: 'new' })}
            >
              Plan Session
            </Button>
          }
        />
        {problem && <FormAlert message={problem} className="" />}
        {notice && <Notice>{notice}</Notice>}
        <ListView
          list={list}
          columns={columns(open)}
          search="Search sessions or courses"
          filters={[
            { name: 'status', label: 'Filter by status', options: statusOptions('session') },
          ]}
          empty={{
            icon: <Radio className="h-8 w-8" aria-hidden="true" />,
            title: 'No live sessions yet',
            description: 'Plan one, and students of the course see it at once.',
          }}
        />
      </div>
      {dialog?.kind === 'new' && <SessionDialog session={null} onClose={close} onDone={done} />}
      {dialog?.kind === 'edit' && (
        <SessionDialog session={dialog.session} onClose={close} onDone={done} />
      )}
      {dialog?.kind === 'cancel' && (
        <ConfirmDialog
          open
          title="Cancel this session?"
          description={`Students are told at once that "${dialog.session.title}" will not take place. This cannot be undone.`}
          confirmLabel="Cancel session"
          destructive
          loading={cancelling}
          onCancel={close}
          onConfirm={() => void cancel(dialog.session)}
        />
      )}
    </DashboardShell>
  );
}
