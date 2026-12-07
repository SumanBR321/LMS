import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  TrendingUp,
  ClipboardList,
  Play,
  Radio,
  ArrowRight,
  Bell,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card, StatTile } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ENROLLED_COURSES, UPCOMING_LIVE_SESSIONS } from '@/lib/mock-learner';

export default function LearnerDashboardPage() {
  const continueCourse = ENROLLED_COURSES[0];
  const nextSession = UPCOMING_LIVE_SESSIONS[0];
  const completedCount = ENROLLED_COURSES.filter((c) => c.status === 'completed').length;
  const overallProgress = Math.round(
    ENROLLED_COURSES.reduce((acc, c) => acc + c.progressPct, 0) / ENROLLED_COURSES.length,
  );

  return (
    <DashboardShell title="Dashboard" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        {/* Welcome header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[28px] leading-9 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
              Welcome back, Jeethendra
            </h2>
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

        {/* 4 Stat tiles */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Enrolled Courses"
            value={ENROLLED_COURSES.length}
            icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Completed"
            value={completedCount}
            icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Overall Progress"
            value={`${overallProgress}%`}
            icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Pending Assignments"
            value={2}
            icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
          />
        </div>

        {/* Main 8/4 grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 8 columns */}
          <div className="space-y-6 lg:col-span-8">
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Continue Learning
              </p>
              <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
                <Link
                  href={`/learn/${continueCourse.slug}/lessons/${continueCourse.lastLessonId}`}
                  className="flex aspect-video w-full shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--navy-800)] sm:w-56"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--white)] text-[var(--navy-900)]">
                    <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  </span>
                </Link>

                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-semibold text-[var(--text-heading)]">
                    {continueCourse.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    {continueCourse.lastModuleTitle} · {continueCourse.lastLessonTitle}
                  </p>
                  <div className="mt-4">
                    <ProgressBar
                      value={continueCourse.progressPct}
                      label={`${continueCourse.completedLessons} of ${continueCourse.totalLessons} lessons`}
                    />
                  </div>
                  <div className="mt-4">
                    <Link
                      href={`/learn/${continueCourse.slug}/lessons/${continueCourse.lastLessonId}`}
                    >
                      <Button variant="primary" size="md">
                        Resume
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </Card>

            {/* My Courses grid */}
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
                {ENROLLED_COURSES.map((course) => (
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
                      <h4 className="mt-2 text-base font-semibold text-[var(--text-heading)]">
                        {course.title}
                      </h4>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {course.instructor}
                      </p>
                      <div className="mt-4">
                        <ProgressBar value={course.progressPct} compact />
                      </div>
                    </div>
                    <div className="mt-4 pt-2">
                      <Link href={`/learn/${course.slug}/lessons/${course.lastLessonId}`}>
                        <Button variant="secondary" size="sm" className="w-full">
                          {course.status === 'completed' ? 'Review course' : 'Resume'}
                        </Button>
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </div>

          {/* Right 4 columns */}
          <div className="space-y-6 lg:col-span-4">
            <Card>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[var(--text-heading)]">
                  Upcoming Live Session
                </h3>
                <Badge variant="brand" icon={<Radio className="h-3 w-3" />}>
                  Live
                </Badge>
              </div>

              <div className="mt-4 flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-900)]">
                  <span className="text-base leading-none font-semibold tabular-nums">
                    {nextSession.day}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold uppercase">
                    {nextSession.month}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-heading)]">
                    {nextSession.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {nextSession.instructor} · {nextSession.time}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex gap-2">
                <a
                  href={nextSession.joinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button variant="primary" size="md" className="w-full">
                    Join Session
                  </Button>
                </a>
                <Link href="/live-sessions">
                  <Button variant="secondary" size="md">
                    All
                  </Button>
                </Link>
              </div>
            </Card>

            <Card>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[var(--text-heading)]">
                  Announcements
                </h3>
              </div>
              <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-sm">
                <li className="py-2.5">
                  <p className="font-medium text-[var(--text-heading)]">
                    Assignment 3 deadline extended
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Web Vulnerability Audit is now due Sunday 11:59 PM IST.
                  </p>
                </li>
                <li className="py-2.5">
                  <p className="font-medium text-[var(--text-heading)]">
                    Certificate issued for AI &amp; ML
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Download your PDF or copy your public verification link.
                  </p>
                </li>
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
