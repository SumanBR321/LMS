'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Circle, Play } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState } from '@/components/ui/Feedback';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ApiError } from '@/lib/api-client';
import { formatLessonLength } from '@/lib/catalog-format';
import { completeLesson, type PlayerCourse } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

interface PlayerContextValue extends PlayerCourse {
  markComplete: (lessonId: string) => Promise<void>;
}

const PlayerContext = React.createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const value = React.useContext(PlayerContext);
  if (!value) throw new Error('usePlayer must be used inside CoursePlayer');
  return value;
}

export function PlayerLoading() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
      <span className="text-sm text-[var(--text-secondary)]">Loading your course</span>
    </div>
  );
}

function PlayerProblem({ slug, error, onRetry }: { slug: string; error: unknown; onRetry: () => void }) {
  const status = error instanceof ApiError ? error.status : 0;
  if (status !== 403 && status !== 404) {
    return <ErrorState message="We could not load this course." onRetry={onRetry} />;
  }
  return (
    <EmptyState
      icon={<Circle className="h-8 w-8" aria-hidden="true" />}
      title={status === 403 ? 'You are not enrolled in this course' : 'Course not found'}
      description={
        status === 403
          ? 'Join or buy the course to open its lessons.'
          : 'This course does not exist or is no longer available.'
      }
      action={
        <Link href={status === 403 ? `/courses/${slug}` : '/my-courses'}>
          <Button variant="primary" size="md">
            {status === 403 ? 'View course' : 'My Courses'}
          </Button>
        </Link>
      }
    />
  );
}

/** The frame around every lesson. It stays in place, so moving between lessons loads nothing twice. */
export function CoursePlayer({ slug, children }: { slug: string; children: React.ReactNode }) {
  const { lessonId } = useParams<{ lessonId?: string }>();
  const { data, error, reload, mutate } = useApi<PlayerCourse>(
    `/courses/${encodeURIComponent(slug)}/learn`,
  );

  const markComplete = React.useCallback(
    async (id: string) => {
      const progress = await completeLesson(id);
      mutate((prev) => ({
        progress,
        course: {
          ...prev.course,
          modules: prev.course.modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l) => (l.id === id ? { ...l, completed: true } : l)),
          })),
        },
      }));
    },
    [mutate],
  );

  const context = React.useMemo(() => data && { ...data, markComplete }, [data, markComplete]);

  if (error) {
    return (
      <div className="mx-auto max-w-[480px] px-4 py-20">
        <PlayerProblem slug={slug} error={error} onRetry={reload} />
      </div>
    );
  }
  if (!context) return <PlayerLoading />;

  const { course, progress } = context;
  const progressLabel = `${progress.completedLessons} of ${progress.totalLessons} lessons`;

  return (
    <PlayerContext.Provider value={context}>
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-body)]">
        <header className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 md:px-6">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href="/my-courses"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>My Courses</span>
              </Link>
              <span aria-hidden="true" className="text-[var(--slate-300)]">
                /
              </span>
              <h1 className="truncate text-base font-semibold text-[var(--text-heading)]">
                {course.title}
              </h1>
            </div>
            <div className="w-full sm:w-52">
              <ProgressBar value={progress.progressPct} compact label={progressLabel} />
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1440px] gap-6 p-4 md:p-6 lg:grid-cols-12">
          <main className="space-y-6 lg:col-span-8">{children}</main>

          <aside className="lg:col-span-4">
            <Card flush className="overflow-hidden">
              <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-4">
                <h2 className="text-sm font-semibold text-[var(--text-heading)]">
                  Course curriculum
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{progressLabel} completed</p>
              </div>
              <nav aria-label="Lessons">
                {course.modules.map((module) => (
                  <section key={module.id}>
                    <h3 className="border-b border-[var(--border-subtle)] px-5 pt-4 pb-2 text-xs font-semibold text-[var(--text-secondary)]">
                      {module.title}
                    </h3>
                    <ul className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
                      {module.lessons.map((lesson) => {
                        const isActive = lesson.id === lessonId;
                        const Icon = lesson.completed ? CheckCircle2 : isActive ? Play : Circle;
                        const details = [
                          formatLessonLength(lesson.durationSec),
                          !lesson.isRequired && 'Optional',
                        ].filter(Boolean);
                        return (
                          <li key={lesson.id}>
                            <Link
                              href={`/learn/${course.slug}/lessons/${lesson.id}`}
                              aria-current={isActive ? 'page' : undefined}
                              className={[
                                'flex items-start gap-3 border-l-[3px] px-4 py-3.5 transition-colors duration-120',
                                isActive
                                  ? 'border-l-[var(--orange-600)] bg-[var(--bg-brand-tint)]'
                                  : 'border-l-transparent hover:bg-[var(--bg-subtle)]',
                              ].join(' ')}
                            >
                              <Icon
                                aria-hidden="true"
                                className={[
                                  'mt-0.5 h-4 w-4 shrink-0',
                                  lesson.completed
                                    ? 'text-[#0A7C34]'
                                    : isActive
                                      ? 'fill-current text-[var(--orange-600)]'
                                      : 'text-[var(--slate-400)]',
                                ].join(' ')}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium text-[var(--text-heading)]">
                                  {lesson.title}
                                  {lesson.completed && <span className="sr-only"> (completed)</span>}
                                </span>
                                {details.length > 0 && (
                                  <span className="mt-0.5 block text-xs tabular-nums text-[var(--text-secondary)]">
                                    {details.join(' · ')}
                                  </span>
                                )}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </nav>
            </Card>
          </aside>
        </div>
      </div>
    </PlayerContext.Provider>
  );
}
