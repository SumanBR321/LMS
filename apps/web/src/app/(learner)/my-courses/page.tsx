'use client';

import * as React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { MyCourseCard } from '@/components/learner/MyCourseCard';
import { NoCourses } from '@/components/learner/NoCourses';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import type { MyCourse } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

type FilterTab = 'all' | 'in_progress' | 'completed';

export default function MyCoursesPage() {
  const [filter, setFilter] = React.useState<FilterTab>('all');

  const { data, error, reload } = useApi<{ enrollments: MyCourse[] }>('/me/enrollments');

  const filtered = (data?.enrollments ?? []).filter(
    (e) => filter === 'all' || e.completed === (filter === 'completed'),
  );

  return (
    <DashboardShell title="My Courses" navItems={LEARNER_NAV_ITEMS}>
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

        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : data.enrollments.length === 0 ? (
          <NoCourses />
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--text-secondary)]">
            {filter === 'completed'
              ? 'You have not completed a course yet.'
              : 'You have no courses in progress.'}
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <MyCourseCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
