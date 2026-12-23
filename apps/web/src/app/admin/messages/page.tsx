'use client';

import * as React from 'react';
import { Mail } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { ListView, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { FormAlert } from '@/components/auth/FormAlert';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Feedback';
import {
  adminErrorMessage,
  deleteMessage,
  setMessageHandled,
  type ContactMessage,
} from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { CONTACT_TOPICS } from '@/lib/contact-api';
import { useList } from '@/lib/use-list';

export default function AdminMessagesPage() {
  const list = useList<ContactMessage>('/admin/messages', 'messages');
  const [removing, setRemoving] = React.useState<ContactMessage | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);

  const run = async (id: string, action: () => Promise<void>) => {
    setBusy(id);
    setProblem(null);
    try {
      await action();
      list.reload();
    } catch (err) {
      setProblem(adminErrorMessage(err));
    } finally {
      setBusy(null);
      setRemoving(null);
    }
  };

  const columns: Column<ContactMessage>[] = [
    {
      header: 'From',
      cell: (m) => (
        <>
          <span className="block font-semibold break-words text-[var(--text-heading)]">{m.name}</span>
          <a
            href={`mailto:${m.email}`}
            className="block text-xs break-all text-[var(--text-link)] hover:underline"
          >
            {m.email}
          </a>
          {m.phone && <span className="block text-xs">{m.phone}</span>}
        </>
      ),
    },
    {
      header: 'Message',
      cell: (m) => (
        <>
          <span className="block text-xs font-semibold">{CONTACT_TOPICS[m.topic]}</span>
          <span className="block max-w-[60ch] whitespace-pre-line break-words text-[var(--text-body)]">
            {m.message}
          </span>
        </>
      ),
    },
    {
      header: 'Status',
      nowrap: true,
      cell: (m) => (
        <>
          <StatusBadge kind="message" status={m.handledAt ? 'handled' : 'new'} />
          <span className="mt-1 block text-xs">{formatIstDateTime(m.createdAt)}</span>
        </>
      ),
    },
    {
      header: 'Actions',
      right: true,
      cell: (m) => (
        <span className="inline-flex flex-col gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="whitespace-nowrap"
            loading={busy === m.id && !removing}
            disabled={busy !== null}
            aria-label={`${m.handledAt ? 'Reopen' : 'Mark handled'}: ${m.name}`}
            onClick={() => void run(m.id, () => setMessageHandled(m.id, !m.handledAt))}
          >
            {m.handledAt ? 'Reopen' : 'Mark handled'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== null}
            aria-label={`Delete message from ${m.name}`}
            onClick={() => setRemoving(m)}
          >
            Delete
          </Button>
        </span>
      ),
    },
  ];

  return (
    <DashboardShell title="Messages" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Messages"
          description="Sent through the contact page. Answer by email, then mark them as handled."
        />
        {problem && <FormAlert message={problem} className="" />}
        <ListView
          list={list}
          columns={columns}
          search="Search name, email or text"
          filters={[
            { name: 'status', label: 'Filter by status', options: statusOptions('message') },
          ]}
          empty={{
            icon: <Mail className="h-8 w-8" aria-hidden="true" />,
            title: 'No messages yet',
            description: 'Messages from the contact page appear here.',
          }}
        />
      </div>
      {removing && (
        <ConfirmDialog
          open
          title="Delete this message?"
          description={`The message from ${removing.name} will be gone for good.`}
          confirmLabel="Delete"
          destructive
          loading={busy !== null}
          onCancel={() => setRemoving(null)}
          onConfirm={() => void run(removing.id, () => deleteMessage(removing.id))}
        />
      )}
    </DashboardShell>
  );
}
