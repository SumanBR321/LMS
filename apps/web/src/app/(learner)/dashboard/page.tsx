'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2, ClipboardList, Play, TrendingUp } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { JoinSessionLink, LiveSessionDetails } from '@/components/learner/LiveSessionDetails';
import { LoadState } from '@/components/learner/LoadState';
import { MyCourseCard } from '@/components/learner/MyCourseCard';
import { NoCourses } from '@/components/learner/NoCourses';
import { WelcomeHeading } from '@/components/learner/WelcomeHeading';
import { Card, StatTile } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatDate } from '@/lib/catalog-format';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { resumePath, type Dashboard, type MyCourse } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

function ContinueLearning({ item }: { item: MyCourse }) {
  const href = resumePath(item);
  return (
    <Card>
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Continue learning
      </p>
      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
        <Link
          href={href}
          aria-label={`Continue ${item.course.title}`}
          className="flex aspect-video w-full shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--navy-800)] sm:w-56"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--white)] text-[var(--navy-900)]">
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
          </span>
        </Link>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold text-[var(--text-heading)]">{item.course.title}</h3>
          {item.resumeLesson && (
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {item.resumeLesson.moduleTitle} · {item.resumeLesson.title}
            </p>
          )}
          <div className="mt-4">
            <ProgressBar
              value={item.progressPct}
              label={`${item.completedLessons} of ${item.totalLessons} lessons`}
            />
          </div>
          <div className="mt-4">
            <Link href={href}>
              <Button variant="primary" size="md">
                {item.completedLessons > 0 ? 'Resume' : 'Start course'}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}

function DashboardContent({ data }: { data: Dashboard }) {
  const { stats, enrollments, nextSession, notifications } = data;
  const unfinished = enrollments.filter((e) => e.canLearn && !e.completed);
  // Prefer a course that was already started over one that was only just added.
  const current = unfinished.find((e) => e.completedLessons > 0) ?? unfinished[0];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Enrolled Courses"
          value={stats.enrolled}
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Completed"
          value={stats.completed}
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Overall Progress"
          value={`${stats.progressPct}%`}
          icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
        />
        <StatTile
          label="Pending Assignments"
          value={stats.pendingAssignments}
          icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {current && <ContinueLearning item={current} />}

          {enrollments.length === 0 ? (
            <NoCourses />
          ) : (
            <div>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[var(--text-heading)]">My Courses</h3>
                <Link
                  href="/my-courses"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-link)] hover:underline"
                >
                  <span>View all</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {enrollments.slice(0, 4).map((item) => (
                  <MyCourseCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--text-heading)]">
                Next live session
              </h3>
              <Link
                href="/live-sessions"
                className="text-sm font-semibold text-[var(--text-link)] hover:underline"
              >
                All
              </Link>
            </div>
            {nextSession ? (
              <div className="mt-4 space-y-5">
                <LiveSessionDetails session={nextSession} />
                <JoinSessionLink session={nextSession} className="block" />
              </div>
            ) : (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                Nothing scheduled for your courses.
              </p>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--text-heading)]">Announcements</h3>
              <Link
                href="/notifications"
                className="text-sm font-semibold text-[var(--text-link)] hover:underline"
              >
                All
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">No announcements yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-sm">
                {notifications.map((n) => (
                  <li key={n.id} className="py-2.5">
                    <p className="font-medium text-[var(--text-heading)]">{n.title}</p>
                    {n.body && (
                      <p className="mt-0.5 line-clamp-2 text-xs break-words text-[var(--text-secondary)]">
                        {n.body}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {formatDate(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

export default function LearnerDashboardPage() {
  const { data, error, reload } = useApi<Dashboard>('/me/dashboard');

  return (
    <DashboardShell title="Dashboard" navItems={LEARNER_NAV_ITEMS}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <WelcomeHeading />
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Continue your learning journey
            </p>
          </div>
          <Link href="/courses">
            <Button variant="secondary" size="md">
              Explore courses
            </Button>
          </Link>
        </div>
        {data ? <DashboardContent data={data} /> : <LoadState error={error} onRetry={reload} />}
      </div>
    </DashboardShell>
  );
}
