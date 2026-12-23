'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { Pages } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { FormAlert } from '@/components/auth/FormAlert';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { authErrorMessage } from '@/lib/auth-api';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { markAllRead, markRead, type Notification } from '@/lib/learning-api';
import { useList } from '@/lib/use-list';

export default function NotificationsPage() {
  const list = useList<Notification>('/me/notifications', 'notifications');
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { rows } = list;
  const unread = list.data?.unread as number | undefined;

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await action();
      // Only unread ones are listed there, so later pages may no longer exist.
      if (list.filters.show) list.setPage(1);
      list.reload();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <DashboardShell title="Notifications" navItems={LEARNER_NAV_ITEMS} unread={unread}>
      <div className="mx-auto max-w-[800px] space-y-6">
        <PageHeader
          title="Notifications"
          description="News about your courses, your orders and the platform."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Show"
                value={list.filters.show ?? ''}
                onChange={(e) => list.setFilter('show', e.target.value)}
                className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
              >
                <option value="">All</option>
                <option value="unread">Unread</option>
              </select>
              <Button
                variant="secondary"
                size="md"
                loading={busy === 'all'}
                disabled={!unread || busy !== null}
                onClick={() => void run('all', markAllRead)}
              >
                Mark all as read
              </Button>
            </div>
          }
        />
        {error && <FormAlert message={error} className="" />}
        {!rows ? (
          <LoadState error={list.error} onRetry={list.reload} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-8 w-8" aria-hidden="true" />}
            title={list.narrowed ? 'Nothing unread' : 'No notifications yet'}
            description={
              list.narrowed ? 'You have read everything.' : 'News will appear here.'
            }
          />
        ) : (
          <Card flush>
            <ul className="divide-y divide-[var(--border-subtle)]">
              {rows.map((n) => (
                <li key={n.id} className="flex items-start gap-3 px-5 py-4">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? '' : 'bg-[var(--orange-600)]'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <h3
                      className={`text-sm break-words text-[var(--text-heading)] ${n.readAt ? 'font-medium' : 'font-semibold'}`}
                    >
                      {!n.readAt && <span className="sr-only">Unread: </span>}
                      {n.title}
                    </h3>
                    {n.body && (
                      <p className="mt-1 text-sm leading-6 whitespace-pre-line break-words text-[var(--text-body)]">
                        {n.body}
                      </p>
                    )}
                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      {formatIstDateTime(n.createdAt)}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-4">
                      {n.link && (
                        <Link
                          href={n.link}
                          onClick={() => {
                            if (!n.readAt) void markRead(n.id).catch(() => undefined);
                          }}
                          className="text-xs font-semibold text-[var(--text-link)] hover:underline"
                        >
                          {n.linkLabel}
                        </Link>
                      )}
                      {!n.readAt && (
                        <Button
                          variant="link"
                          size="sm"
                          className="text-xs font-semibold"
                          aria-label={`Mark as read: ${n.title}`}
                          loading={busy === n.id}
                          disabled={busy !== null}
                          onClick={() => void run(n.id, () => markRead(n.id))}
                        >
                          Mark as read
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Pages list={list} />
      </div>
    </DashboardShell>
  );
}
