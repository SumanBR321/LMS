'use client';

import Link from 'next/link';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { NoCourses } from '@/components/learner/NoCourses';
import { Card, StatTile } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { formatDuration } from '@/lib/catalog-format';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { resumePath, type MyCourse } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

function ProgressContent({ courses }: { courses: MyCourse[] }) {
  const completedLessons = courses.reduce((sum, c) => sum + c.completedLessons, 0);
  const totalLessons = courses.reduce((sum, c) => sum + c.totalLessons, 0);
  const learnedSec = courses.reduce((sum, c) => sum + c.learnedSec, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Courses"
          value={courses.length}
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Lessons Completed"
          value={`${completedLessons} / ${totalLessons}`}
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Completed Lesson Time"
          value={formatDuration(learnedSec) || '0m'}
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-[var(--text-heading)]">Course-by-Course Progress</h2>
        <div className="mt-5 space-y-6">
          {courses.map((item) => (
            <div key={item.id} className="space-y-2 border-b border-[var(--border-subtle)] pb-5 last:border-b-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-base font-semibold text-[var(--text-heading)]">{item.course.title}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {[
                      `${item.completedLessons} of ${item.totalLessons} lessons`,
                      formatDuration(item.learnedSec),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <Link href={resumePath(item)}>
                  <Button variant="secondary" size="sm">
                    Open course
                  </Button>
                </Link>
              </div>
              <ProgressBar value={item.progressPct} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function ProgressPage() {
  const { data, error, reload } = useApi<{ enrollments: MyCourse[] }>('/me/enrollments');
  const courses = data?.enrollments.filter((e) => e.canLearn);

  return (
    <DashboardShell title="Progress Tracking" navItems={LEARNER_NAV_ITEMS}>
      {!courses ? (
        <LoadState error={error} onRetry={reload} />
      ) : courses.length === 0 ? (
        <NoCourses />
      ) : (
        <ProgressContent courses={courses} />
      )}
    </DashboardShell>
  );
}
