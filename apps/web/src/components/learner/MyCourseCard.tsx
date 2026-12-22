import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatDate } from '@/lib/catalog-format';
import { resumePath, type MyCourse } from '@/lib/learning-api';

export function MyCourseCard({ item }: { item: MyCourse }) {
  const { course, canLearn, completed } = item;
  const action = completed
    ? 'Review course'
    : item.completedLessons > 0
      ? 'Resume'
      : 'Start course';

  return (
    <Card compact className="flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {course.category?.name}
          </span>
          {canLearn ? (
            <Badge variant={completed ? 'success' : 'brand'}>
              {completed ? 'Completed' : 'In progress'}
            </Badge>
          ) : (
            <Badge>No access</Badge>
          )}
        </div>
        <h3 className="mt-2 text-base font-semibold text-[var(--text-heading)]">{course.title}</h3>
        {course.instructorName && (
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{course.instructorName}</p>
        )}
        <div className="mt-4">
          <ProgressBar
            value={item.progressPct}
            compact
            label={`${item.completedLessons} of ${item.totalLessons} lessons`}
          />
        </div>
      </div>
      <div className="mt-5">
        {canLearn ? (
          <>
            <Link href={resumePath(item)}>
              <Button variant="primary" size="md" className="w-full">
                {action}
              </Button>
            </Link>
            {item.expiresAt && (
              <p className="mt-2 text-center text-xs text-[var(--text-muted)]">
                Access until {formatDate(item.expiresAt)}
              </p>
            )}
          </>
        ) : (
          <p className="text-xs leading-5 text-[var(--text-secondary)]">
            Your access has ended or this course is no longer available.{' '}
            <Link href="/contact" className="font-medium text-[var(--text-link)] hover:underline">
              Contact support
            </Link>
          </p>
        )}
      </div>
    </Card>
  );
}
