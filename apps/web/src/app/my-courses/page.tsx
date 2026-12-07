'use client';

import * as React from 'react';
import Link from 'next/link';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ENROLLED_COURSES } from '@/lib/mock-learner';

type FilterTab = 'all' | 'in_progress' | 'completed';

export default function MyCoursesPage() {
  const [filter, setFilter] = React.useState<FilterTab>('all');

  const filtered = ENROLLED_COURSES.filter((c) => {
    if (filter === 'all') return true;
    return c.status === filter;
  });

  return (
    <DashboardShell title="My Courses" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Enrolled Courses</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Resume your lessons or revisit completed courses.
            </p>
          </div>

          <div className="flex border-b border-[var(--border-subtle)]" role="tablist">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'completed', label: 'Completed' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={[
                    'h-11 px-4 text-sm transition-colors duration-120',
                    active
                      ? 'border-b-2 border-[var(--orange-600)] font-semibold text-[var(--text-heading)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => (
            <Card key={course.slug} compact className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {course.category}
                  </span>
                  <Badge variant={course.status === 'completed' ? 'success' : 'brand'}>
                    {course.status === 'completed' ? 'Completed' : 'In Progress'}
                  </Badge>
                </div>
                <h3 className="mt-2 text-base font-semibold text-[var(--text-heading)]">
                  {course.title}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{course.instructor}</p>
                <div className="mt-4">
                  <ProgressBar
                    value={course.progressPct}
                    compact
                    label={`${course.completedLessons} / ${course.totalLessons} lessons`}
                  />
                </div>
              </div>

              <div className="mt-5 pt-2">
                <Link href={`/learn/${course.slug}/lessons/${course.lastLessonId}`}>
                  <Button variant="primary" size="md" className="w-full">
                    {course.status === 'completed' ? 'Review Course' : 'Resume Lesson'}
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
