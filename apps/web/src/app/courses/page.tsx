import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { CourseCard } from '@/components/course/CourseCard';
import { CourseFilterForm } from '@/components/course/CourseFilterForm';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';
import { getCategories, getCourses } from '@/lib/catalog';
import { plural } from '@/lib/catalog-format';
import { parseFilters, toQuery } from '@/lib/course-filters';

export const metadata: Metadata = {
  title: 'Courses | JASKRON Learning Platform',
  description: 'Browse practical courses in cybersecurity, AI, data analytics and engineering.',
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function CourseResults({ searchParams }: PageProps) {
  const filters = parseFilters(await searchParams);
  const [categories, { courses, total, pageSize }] = await Promise.all([
    getCategories(),
    getCourses(toQuery(filters)),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const pageHref = (page: number) => {
    const query = toQuery({ ...filters, page });
    return query ? `/courses?${query}` : '/courses';
  };
  const filtered = Boolean(
    filters.q || filters.category.length || filters.level.length || filters.price,
  );

  return (
    <CourseFilterForm
      filters={filters}
      categories={categories}
      summary={`${plural(total, 'course')}${filters.q ? ` for "${filters.q}"` : ''}`}
    >
      {courses.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-8 w-8" aria-hidden="true" />}
          title={filtered ? 'No courses match' : 'No courses here yet'}
          description={
            filtered
              ? 'Try a different search or remove a filter.'
              : 'New courses will appear here once they are published.'
          }
          action={
            (filtered || filters.page > 1) && (
              <Link href="/courses">
                <Button type="button" variant="secondary" size="md">
                  Show all courses
                </Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}

      {pageCount > 1 && courses.length > 0 && (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-between gap-4 text-sm">
          {filters.page > 1 ? (
            <Link href={pageHref(filters.page - 1)} className="font-semibold text-[var(--text-link)] hover:underline">
              Previous
            </Link>
          ) : (
            <span className="text-[var(--text-muted)]">Previous</span>
          )}
          <span className="tabular-nums text-[var(--text-secondary)]">
            Page {filters.page} of {pageCount}
          </span>
          {filters.page < pageCount ? (
            <Link href={pageHref(filters.page + 1)} className="font-semibold text-[var(--text-link)] hover:underline">
              Next
            </Link>
          ) : (
            <span className="text-[var(--text-muted)]">Next</span>
          )}
        </nav>
      )}
    </CourseFilterForm>
  );
}

function ResultsSkeleton() {
  return (
    <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 md:px-6 lg:grid-cols-12">
      <div className="h-80 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)] lg:col-span-3" />
      <div className="grid gap-6 sm:grid-cols-2 lg:col-span-9 xl:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-80 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)]" />
        ))}
      </div>
    </div>
  );
}

export default function CoursesPage({ searchParams }: PageProps) {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-surface)] pt-10 pb-6">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <h1 className="text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
            Courses
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Browse practical courses designed for hands-on skill building.
          </p>
        </div>
      </section>
      <Suspense fallback={<ResultsSkeleton />}>
        <CourseResults searchParams={searchParams} />
      </Suspense>
    </PublicLayout>
  );
}
