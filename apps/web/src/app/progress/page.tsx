import Link from 'next/link';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card, StatTile } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { ENROLLED_COURSES } from '@/lib/mock-learner';

export default function ProgressPage() {
  const totalHours = ENROLLED_COURSES.reduce((sum, c) => sum + c.hoursLearned, 0);
  const completedLessons = ENROLLED_COURSES.reduce((sum, c) => sum + c.completedLessons, 0);
  const totalLessons = ENROLLED_COURSES.reduce((sum, c) => sum + c.totalLessons, 0);

  return (
    <DashboardShell title="Progress Tracking" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile
            label="Active Courses"
            value={ENROLLED_COURSES.length}
            icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Lessons Completed"
            value={`${completedLessons} / ${totalLessons}`}
            icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label="Learning Hours"
            value={`${totalHours.toFixed(1)} hrs`}
            icon={<Clock className="h-5 w-5" aria-hidden="true" />}
          />
        </div>

        <Card>
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">Course-by-Course Progress</h2>
          <div className="mt-5 space-y-6">
            {ENROLLED_COURSES.map((course) => (
              <div key={course.slug} className="space-y-2 border-b border-[var(--border-subtle)] pb-5 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-base font-semibold text-[var(--text-heading)]">{course.title}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {course.completedLessons} of {course.totalLessons} lessons · {course.hoursLearned} hrs
                    </p>
                  </div>
                  <Link href={`/learn/${course.slug}/lessons/${course.lastLessonId}`}>
                    <Button variant="secondary" size="sm">
                      Open course
                    </Button>
                  </Link>
                </div>
                <ProgressBar value={course.progressPct} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}

