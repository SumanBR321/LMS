'use client';

import Link from 'next/link';
import { ListChecks } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { plural } from '@/lib/catalog-format';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import type { MyQuiz, QuizOverview } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

function state({ passed, inProgress, attempts, attemptsLeft }: QuizOverview): [BadgeVariant, string, string] {
  if (inProgress) return ['warning', 'In progress', 'Continue'];
  if (passed) return ['success', 'Passed', 'Review'];
  if (attempts.length === 0) return ['info', 'Not started', 'Open quiz'];
  return attemptsLeft === 0 ? ['danger', 'Not passed', 'Review'] : ['warning', 'Not passed yet', 'Try again'];
}

export default function AssessmentsPage() {
  const { data, error, reload } = useApi<{ quizzes: MyQuiz[] }>('/me/quizzes');
  return (
    <DashboardShell title="Assessments" navItems={LEARNER_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader title="Quizzes" description="The quizzes in your courses, and how you did." />
        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : data.quizzes.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-8 w-8" aria-hidden="true" />}
            title="No quizzes yet"
            description="Quizzes in your courses will appear here."
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {data.quizzes.map(({ lessonId, title, course, overview }) => {
              const [variant, label, action] = state(overview);
              const best = Math.max(0, ...overview.attempts.map((a) => a.scorePct));
              return (
                <li key={lessonId}>
                  <Card compact className="flex h-full flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-[var(--text-secondary)]">
                          {course.title}
                        </p>
                        <Badge variant={variant} className="whitespace-nowrap">
                          {label}
                        </Badge>
                      </div>
                      <h3 className="mt-2 text-base font-semibold break-words text-[var(--text-heading)]">
                        {title}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {[
                          plural(overview.questionCount, 'question'),
                          overview.durationMin && `${overview.durationMin} min`,
                          overview.attempts.length > 0 && `best score ${best}%`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <Link
                      href={`/learn/${course.slug}/lessons/${lessonId}`}
                      aria-label={`${action}: ${title}`}
                    >
                      <Button
                        variant={overview.passed ? 'secondary' : 'primary'}
                        size="md"
                        className="w-full"
                      >
                        {action}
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
