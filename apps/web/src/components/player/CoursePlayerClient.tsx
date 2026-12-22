'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Pause,
  Play,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useSession } from '@/components/auth/SessionProvider';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { EnrolledCourse, PlayerLesson } from '@/lib/mock-learner';

export function CoursePlayerClient({
  course,
  lessons,
  activeLessonId,
}: {
  course: EnrolledCourse;
  lessons: PlayerLesson[];
  activeLessonId: string;
}) {
  const { user } = useSession();
  const [completedIds, setCompletedIds] = React.useState<string[]>(() =>
    lessons.filter((l) => l.completed).map((l) => l.id),
  );
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState('1x');

  const currentIdx = Math.max(
    0,
    lessons.findIndex((l) => l.id === activeLessonId),
  );
  const activeLesson = lessons[currentIdx] ?? lessons[0];
  const prevLesson = currentIdx > 0 ? lessons[currentIdx - 1] : null;
  const nextLesson = currentIdx < lessons.length - 1 ? lessons[currentIdx + 1] : null;

  const isCompleted = completedIds.includes(activeLesson.id);
  const pct = Math.round((completedIds.length / lessons.length) * 100);

  const toggleComplete = () => {
    setCompletedIds((prev) =>
      prev.includes(activeLesson.id)
        ? prev.filter((id) => id !== activeLesson.id)
        : [...prev, activeLesson.id],
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-body)]">
      {/* Top player header */}
      <header className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 md:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/my-courses"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>My Courses</span>
            </Link>
            <span className="text-[var(--slate-300)]">/</span>
            <h1 className="text-base font-semibold text-[var(--text-heading)]">{course.title}</h1>
          </div>
          <div className="w-48">
            <ProgressBar
              value={pct}
              compact
              label={`${completedIds.length}/${lessons.length} lessons`}
            />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] gap-6 p-4 md:p-6 lg:grid-cols-12">
        {/* Main video & lesson pane */}
        <div className="space-y-6 lg:col-span-8">
          {/* Flat navy-950 16:9 stage */}
          <div className="relative aspect-video overflow-hidden rounded-[var(--radius-lg)] bg-[var(--navy-950)] text-[var(--white)]">
            {/* Dynamic watermark overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 right-5 select-none font-mono text-xs text-white/25"
            >
              {user?.email} · ID:{user?.id.slice(0, 8)}
            </div>

            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--slate-400)]">
                {activeLesson.moduleTitle}
              </p>
              <p className="mt-2 max-w-md text-lg font-semibold text-[var(--white)]">
                {activeLesson.title}
              </p>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pause lesson' : 'Play lesson'}
                className="mt-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--white)] text-[var(--navy-950)] transition-colors hover:bg-[var(--slate-100)]"
              >
                {playing ? (
                  <Pause className="h-6 w-6" />
                ) : (
                  <Play className="h-6 w-6 fill-current" />
                )}
              </button>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-[var(--slate-300)]">
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Resume from 12:34 · Signed short-lived stream
              </span>
            </div>

            {/* Flat translucent bottom control bar (no gradient) */}
            <div className="absolute right-0 bottom-0 left-0 bg-[rgba(11,18,32,0.80)] px-4 py-2.5">
              <div className="mb-2 h-1 w-full rounded-full bg-white/30">
                <div className="h-full w-[38%] rounded-full bg-[var(--orange-600)]" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="font-medium hover:text-[var(--orange-500)]"
                  >
                    {playing ? 'Pause' : 'Play'}
                  </button>
                  <span className="tabular-nums text-[var(--slate-300)]">
                    12:34 / {activeLesson.duration}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="playback-speed" className="sr-only">
                    Playback speed
                  </label>
                  <select
                    id="playback-speed"
                    value={speed}
                    onChange={(e) => setSpeed(e.target.value)}
                    className="rounded bg-[var(--navy-800)] px-2 py-0.5 text-xs text-[var(--white)]"
                  >
                    {['0.75x', '1x', '1.25x', '1.5x', '2x'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Lesson actions & notes */}
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {activeLesson.moduleTitle}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-[var(--text-heading)]">
                  {activeLesson.title}
                </h2>
              </div>
              <Button
                variant={isCompleted ? 'secondary' : 'primary'}
                size="md"
                onClick={toggleComplete}
                leadingIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                {isCompleted ? 'Completed' : 'Mark complete'}
              </Button>
            </div>

            <p className="mt-3 max-w-[70ch] text-sm leading-6 text-[var(--text-body)]">
              {activeLesson.summary}
            </p>

            {activeLesson.materials.length > 0 && (
              <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                <h3 className="text-sm font-semibold text-[var(--text-heading)]">
                  Notes &amp; Study Materials
                </h3>
                <ul className="mt-3 divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
                  {activeLesson.materials.map((mat) => (
                    <li
                      key={mat.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                    >
                      <span className="flex items-center gap-2.5 text-[var(--text-body)]">
                        <FileText className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                        <span>{mat.title}</span>
                        <span className="text-xs text-[var(--text-muted)]">({mat.size})</span>
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        leadingIcon={<Download className="h-3.5 w-3.5" />}
                      >
                        Download
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              {prevLesson ? (
                <Link href={`/learn/${course.slug}/lessons/${prevLesson.id}`}>
                  <Button variant="secondary" size="sm" leadingIcon={<ChevronLeft className="h-4 w-4" />}>
                    Previous
                  </Button>
                </Link>
              ) : (
                <span />
              )}

              {nextLesson ? (
                <Link href={`/learn/${course.slug}/lessons/${nextLesson.id}`}>
                  <Button variant="primary" size="sm">
                    <span className="inline-flex items-center gap-1">
                      Next lesson
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </Button>
                </Link>
              ) : (
                <Link href="/certificates">
                  <Button variant="primary" size="sm">
                    View Certificates
                  </Button>
                </Link>
              )}
            </div>
          </Card>
        </div>

        {/* Right curriculum sidebar */}
        <aside className="lg:col-span-4">
          <Card flush className="overflow-hidden">
            <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-4">
              <h2 className="text-sm font-semibold text-[var(--text-heading)]">Course Curriculum</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {completedIds.length} of {lessons.length} completed
              </p>
            </div>
            <ul className="divide-y divide-[var(--border-subtle)]">
              {lessons.map((lesson) => {
                const isActive = lesson.id === activeLesson.id;
                const done = completedIds.includes(lesson.id);
                return (
                  <li key={lesson.id}>
                    <Link
                      href={`/learn/${course.slug}/lessons/${lesson.id}`}
                      className={[
                        'flex items-start gap-3 px-4 py-3.5 transition-colors duration-120',
                        isActive
                          ? 'border-l-[3px] border-l-[var(--orange-600)] bg-[var(--bg-brand-tint)]'
                          : 'hover:bg-[var(--bg-subtle)]',
                      ].join(' ')}
                    >
                      {done ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#0A7C34]"
                          aria-label="Completed"
                        />
                      ) : isActive ? (
                        <Play
                          className="mt-0.5 h-4 w-4 shrink-0 fill-current text-[var(--orange-600)]"
                          aria-label="Current lesson"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--slate-400)]"
                          aria-label="Not started"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[var(--text-heading)]">
                          {lesson.title}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                          {lesson.duration}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
