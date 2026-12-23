'use client';

import Link from 'next/link';
import { CheckCircle2, Circle, CircleDot } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { SOURCES } from '@/components/admin/EnrollmentTable';
import { LESSON_TYPES } from '@/components/admin/LessonForm';
import { BackLink, NotFoundState } from '@/components/admin/PageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { LoadState } from '@/components/learner/LoadState';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { EnrollmentProgress } from '@/lib/admin-api';
import { ApiError } from '@/lib/api-client';
import { formatDate, plural } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';

type Lesson = EnrollmentProgress['modules'][number]['lessons'][number];

function lessonState(lesson: Lesson) {
  if (lesson.completed) {
    const when = lesson.completedAt ? ` on ${formatDate(lesson.completedAt)}` : '';
    return { Icon: CheckCircle2, color: 'text-[#0A7C34]', text: `Finished${when}` };
  }
  return lesson.started
    ? { Icon: CircleDot, color: 'text-[var(--orange-600)]', text: 'Started' }
    : { Icon: Circle, color: 'text-[var(--slate-400)]', text: 'Not started' };
}

/** How far one student is in one course, lesson by lesson. */
export function EnrollmentProgressView({ id }: { id: string }) {
  const { data, error, reload } = useApi<EnrollmentProgress>(`/admin/enrollments/${id}`);

  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return (
      <NotFoundState title="Enrollment not found" href="/admin/enrollments" back="Back to enrollments" />
    );
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { enrollment, modules, lastActiveAt } = data;
  const required = modules.flatMap((m) => m.lessons).filter((l) => l.isRequired);
  const done = required.filter((l) => l.completed).length;
  return (
    <div className="max-w-[800px] space-y-6">
      <div className="space-y-1">
        <BackLink href="/admin/enrollments">Back to enrollments</BackLink>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
            <Link href={`/admin/students/${enrollment.learner.id}`} className="hover:underline">
              {enrollment.learner.fullName}
            </Link>
          </h2>
          <StatusBadge kind="enrollment" status={enrollment.status} />
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          {enrollment.course.title}. {SOURCES[enrollment.source]}, {formatDate(enrollment.enrolledAt)}.
        </p>
      </div>

      <Card compact className="space-y-3">
        <ProgressBar
          value={enrollment.progressPct}
          label={`${done} of ${required.length} required lessons`}
        />
        <p className="text-sm text-[var(--text-secondary)]">
          {lastActiveAt ? `Last active ${formatIstDateTime(lastActiveAt)}` : 'Has not opened a lesson yet.'}
        </p>
      </Card>

      {modules.map((module) => (
        <Card key={module.id} flush className="overflow-hidden">
          <h3 className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3 text-base font-semibold text-[var(--text-heading)]">
            {module.title}
          </h3>
          <ul className="divide-y divide-[var(--border-subtle)]">
            {module.lessons.map((lesson) => {
              const { Icon, color, text } = lessonState(lesson);
              return (
                <li key={lesson.id} className="flex items-start gap-3 px-5 py-3">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium break-words text-[var(--text-heading)]">
                      {lesson.title}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {[
                        text,
                        LESSON_TYPES.find((t) => t.value === lesson.type)?.label,
                        !lesson.isRequired && 'Optional',
                        lesson.bestScorePct !== null &&
                          `Best score ${lesson.bestScorePct}% in ${plural(lesson.quizAttempts, 'attempt')}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </div>
  );
}
