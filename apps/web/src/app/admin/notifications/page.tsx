'use client';

import * as React from 'react';
import { Megaphone, Plus } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { AnnouncementDialog } from '@/components/admin/AnnouncementDialog';
import { ListView, type Column } from '@/components/admin/ListView';
import { Notice, PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { FormAlert } from '@/components/auth/FormAlert';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Feedback';
import { adminErrorMessage, deleteAnnouncement, type AdminAnnouncement } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useList } from '@/lib/use-list';

type Dialog = { kind: 'new' } | { kind: 'edit' | 'delete'; item: AdminAnnouncement } | null;

const columns = (open: (dialog: Dialog) => void): Column<AdminAnnouncement>[] => [
  {
    header: 'Announcement',
    cell: (a) => (
      <>
        <span className="block font-semibold break-words text-[var(--text-heading)]">{a.title}</span>
        <span className="line-clamp-2 max-w-[48ch] text-xs break-words">{a.body}</span>
      </>
    ),
  },
  { header: 'Who gets it', cell: (a) => a.audienceTitle ?? 'All students' },
  {
    header: 'Status',
    nowrap: true,
    cell: (a) => (
      <>
        <StatusBadge kind="announcement" status={a.sentAt ? 'sent' : 'scheduled'} />
        <span className="mt-1 block text-xs">{formatIstDateTime(a.sentAt ?? a.publishAt)}</span>
      </>
    ),
  },
  {
    header: 'Read',
    right: true,
    nowrap: true,
    cell: (a) => (a.sentAt ? `${a.read} of ${a.people}` : ''),
  },
  {
    header: 'Emails',
    right: true,
    nowrap: true,
    cell: (a) =>
      !a.sendEmail ? (
        'No'
      ) : !a.sentAt ? (
        'Yes'
      ) : (
        <>
          <span className="block">{a.emailed} sent</span>
          {a.emailsWaiting > 0 && <span className="block text-xs">{a.emailsWaiting} waiting</span>}
          {a.emailsNotSent > 0 && (
            <span className="block text-xs font-semibold text-[#B91C1C]">
              {a.emailsNotSent} not sent
            </span>
          )}
        </>
      ),
  },
  {
    header: 'Actions',
    right: true,
    cell: (item) => (
      <span className="inline-flex flex-col gap-2 xl:flex-row">
        {!item.sentAt && (
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Edit ${item.title}`}
            onClick={() => open({ kind: 'edit', item })}
          >
            Edit
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Delete ${item.title}`}
          onClick={() => open({ kind: 'delete', item })}
        >
          Delete
        </Button>
      </span>
    ),
  },
];

export default function AdminAnnouncementsPage() {
  const list = useList<AdminAnnouncement>('/admin/announcements', 'announcements');
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);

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

  const remove = async (item: AdminAnnouncement) => {
    setDeleting(true);
    try {
      await deleteAnnouncement(item.id);
      done(`"${item.title}" is deleted.`);
    } catch (err) {
      setProblem(adminErrorMessage(err));
      close();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell title="Announcements" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Announcements"
          description="Messages to students. They appear under Notifications, and by email if you choose."
          action={
            <Button
              variant="primary"
              size="md"
              leadingIcon={<Plus className="h-4 w-4" />}
              onClick={() => open({ kind: 'new' })}
            >
              New Announcement
            </Button>
          }
        />
        {problem && <FormAlert message={problem} className="" />}
        {notice && <Notice>{notice}</Notice>}
        <ListView
          list={list}
          columns={columns(open)}
          search="Search titles"
          filters={[
            { name: 'status', label: 'Filter by status', options: statusOptions('announcement') },
          ]}
          empty={{
            icon: <Megaphone className="h-8 w-8" aria-hidden="true" />,
            title: 'No announcements yet',
            description: 'Write one to tell students about news or changes.',
          }}
        />
      </div>
      {dialog?.kind === 'new' && (
        <AnnouncementDialog announcement={null} onClose={close} onDone={done} />
      )}
      {dialog?.kind === 'edit' && (
        <AnnouncementDialog announcement={dialog.item} onClose={close} onDone={done} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          open
          title="Delete this announcement?"
          description={
            dialog.item.sentAt
              ? `"${dialog.item.title}" will disappear from every student's notifications. Emails that were already sent cannot be called back.`
              : `"${dialog.item.title}" will not be sent.`
          }
          confirmLabel="Delete"
          destructive
          loading={deleting}
          onCancel={close}
          onConfirm={() => void remove(dialog.item)}
        />
      )}
    </DashboardShell>
  );
}
