import Link from 'next/link';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ASSIGNMENTS, type AssignmentItem } from '@/lib/mock-learner';

const statusBadge: Record<AssignmentItem['status'], { label: string; variant: BadgeVariant }> = {
  not_started: { label: 'Pending', variant: 'neutral' },
  submitted: { label: 'Submitted', variant: 'info' },
  under_review: { label: 'Under Review', variant: 'warning' },
  graded: { label: 'Graded', variant: 'success' },
};

export default function AssignmentsPage() {
  return (
    <DashboardShell title="Assignments" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Assignments</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Submit practical coursework and review instructor feedback.
          </p>
        </div>

        <div className="space-y-4">
          {ASSIGNMENTS.map((item) => {
            const badge = statusBadge[item.status];
            return (
              <Card key={item.id} compact className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      {item.courseTitle}
                    </span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                    {item.score && (
                      <span className="text-xs font-semibold tabular-nums text-[#0A7C34]">
                        Score: {item.score}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-[var(--text-heading)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">Due: {item.dueDate}</p>
                </div>
                <Link href={`/assignments/${item.id}`}>
                  <Button variant={item.status === 'not_started' ? 'primary' : 'secondary'} size="md">
                    {item.status === 'not_started' ? 'Submit' : 'View details'}
                  </Button>
                </Link>
              </Card>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}

