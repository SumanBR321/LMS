import { Radio } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { UPCOMING_LIVE_SESSIONS } from '@/lib/mock-learner';

export default function LiveSessionsPage() {
  return (
    <DashboardShell title="Live Sessions" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Live Sessions</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Join scheduled live instructor sessions for your enrolled courses.
          </p>
        </div>

        <div className="space-y-4">
          {UPCOMING_LIVE_SESSIONS.map((session) => (
            <Card key={session.id} compact className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-900)]">
                  <span className="text-base leading-none font-semibold tabular-nums">
                    {session.day}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold uppercase">{session.month}</span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-[var(--text-heading)]">
                      {session.title}
                    </h3>
                    <Badge
                      variant={session.status === 'live' ? 'brand' : 'info'}
                      icon={session.status === 'live' ? <Radio className="h-3 w-3" /> : undefined}
                    >
                      {session.status === 'live' ? 'Live Now' : 'Upcoming'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {session.courseTitle} · {session.instructor} · {session.time}
                  </p>
                </div>
              </div>

              <a href={session.joinUrl} target="_blank" rel="noopener noreferrer">
                <Button variant={session.status === 'live' ? 'primary' : 'secondary'} size="md">
                  {session.status === 'live' ? 'Join Session' : 'Session link'}
                </Button>
              </a>
            </Card>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}

