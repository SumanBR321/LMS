'use client';

import { Radio } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { JoinSessionLink, LiveSessionDetails } from '@/components/learner/LiveSessionDetails';
import { LoadState } from '@/components/learner/LoadState';
import type { LiveSession } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

export default function LiveSessionsPage() {
  const { data, error, reload } = useApi<{ sessions: LiveSession[] }>('/me/live-sessions');

  return (
    <DashboardShell title="Live Sessions" navItems={LEARNER_NAV_ITEMS}>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Live Sessions</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Join scheduled live instructor sessions for your enrolled courses.
          </p>
        </div>

        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : data.sessions.length === 0 ? (
          <EmptyState
            icon={<Radio className="h-8 w-8" aria-hidden="true" />}
            title="No sessions scheduled"
            description="Upcoming sessions for your courses will appear here."
          />
        ) : (
          <div className="space-y-4">
            {data.sessions.map((session) => (
              <Card
                key={session.id}
                compact
                className="flex flex-wrap items-center justify-between gap-4"
              >
                <LiveSessionDetails session={session} />
                <JoinSessionLink session={session} />
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

