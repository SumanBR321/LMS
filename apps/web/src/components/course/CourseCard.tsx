import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { CategoryIcon } from '@/components/course/CategoryIcon';
import type { CourseCardData } from '@/lib/catalog';
import { formatDuration, formatPrice } from '@/lib/catalog-format';

export function CourseCard({ course }: { course: CourseCardData }) {
  const badge = course.pricePaise === 0 ? 'Free' : course.isNew ? 'New' : null;
  return (
    <Link href={`/courses/${course.slug}`}>
      <Card flush interactive className="flex h-full flex-col justify-between overflow-hidden">
        <div>
          <div className="relative flex aspect-video items-center justify-center bg-[var(--navy-800)]">
            {badge && (
              <span className="absolute top-3 left-3 rounded-[6px] bg-[var(--white)] px-2 py-0.5 text-xs font-semibold text-[var(--navy-950)]">
                {badge}
              </span>
            )}
            <CategoryIcon slug={course.category?.slug} className="h-8 w-8 text-[var(--slate-300)]" />
          </div>
          <div className="p-4">
            {course.category && (
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {course.category.name}
              </p>
            )}
            <h3 className="mt-1 line-clamp-2 text-base font-semibold text-[var(--text-heading)]">
              {course.title}
            </h3>
            {course.instructorName && (
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{course.instructorName}</p>
            )}
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {[formatDuration(course.durationSec), course.level].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] px-4 py-3">
          <span className="text-base font-semibold tabular-nums text-[var(--text-heading)]">
            {formatPrice(course.pricePaise)}
          </span>
          {course.compareAtPaise && (
            <span className="text-xs tabular-nums text-[var(--text-muted)] line-through">
              {formatPrice(course.compareAtPaise)}
            </span>
          )}
        </div>
      </Card>
    </Link>
  );
}
