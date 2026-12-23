'use client';

import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { PageHeader } from '@/components/admin/PageHeader';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { ASSIGNMENT_STATUS } from '@/components/player/AssignmentPanel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import type { AssignmentRow } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

export default function AssignmentsPage() {
  const { data, error, reload } = useApi<{ assignments: AssignmentRow[] }>('/me/assignments');
  return (
    <DashboardShell title="Assignments" navItems={LEARNER_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader title="Assignments" description="Practical work in your courses, and the feedback on it." />
        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : data.assignments.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-8 w-8" aria-hidden="true" />}
            title="No assignments yet"
            description="Assignments in your courses will appear here."
          />
        ) : (
          <ul className="space-y-4">
            {data.assignments.map(({ lessonId, title, course, assignment }) => {
              const [variant, label] = ASSIGNMENT_STATUS[assignment.status];
              const todo = assignment.status === 'open' || assignment.status === 'returned';
              return (
                <li key={lessonId}>
                  <Card compact className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                          {course.title}
                        </span>
                        <Badge variant={variant}>{label}</Badge>
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold break-words text-[var(--text-heading)]">
                        {title}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {[
                          assignment.score !== null &&
                            `${assignment.score} of ${assignment.maxScore} points`,
                          todo && assignment.dueAt && `Due ${formatIstDateTime(assignment.dueAt)}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <Link href={`/learn/${course.slug}/lessons/${lessonId}`} aria-label={`Open ${title}`}>
                      <Button variant={todo ? 'primary' : 'secondary'} size="md">
                        Open
                      </Button>
                    </Link>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DashboardShell>
  );
}
