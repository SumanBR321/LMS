import Link from 'next/link';
import { Search, Lock } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatInrFromPaise } from '@jaskron/shared';

const catalogCourses = [
  {
    slug: 'cybersecurity-ethical-hacking',
    category: 'Cybersecurity',
    title: 'Cybersecurity & Ethical Hacking',
    instructor: 'Dr. Arun Kumar B R',
    duration: '18h 30m',
    level: 'Intermediate',
    pricePaise: 499900,
    compareAtPaise: 799900,
  },
  {
    slug: 'ai-ml-fundamentals',
    category: 'AI / ML',
    title: 'AI & Machine Learning Fundamentals',
    instructor: 'Farah Iqbal',
    duration: '14h 00m',
    level: 'Beginner',
    pricePaise: 399900,
    compareAtPaise: 599900,
  },
  {
    slug: 'data-analyst-power-bi',
    category: 'Data Analyst',
    title: 'Data Analyst & Power BI',
    instructor: 'Daniel Chen',
    duration: '12h 15m',
    level: 'Beginner',
    pricePaise: 349900,
    compareAtPaise: null,
  },
  {
    slug: 'modern-javascript-patterns',
    category: 'Full Stack',
    title: 'Modern JavaScript Patterns',
    instructor: 'Noor Al-Sayed',
    duration: '10h 45m',
    level: 'Intermediate',
    pricePaise: 0,
    compareAtPaise: null,
  },
];

export default function CoursesPage() {
  return (
    <PublicLayout>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] py-10">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <h1 className="text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
            Courses
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Browse practical courses designed for hands-on skill building.
          </p>
          <div className="mt-6 flex max-w-xl items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                placeholder="Search courses, skills, or instructors"
                aria-label="Search courses"
                className="h-12 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-4 pl-10 text-sm text-[var(--text-heading)] placeholder:text-[var(--text-muted)] focus:border-[var(--orange-600)] focus:outline-none"
              />
            </div>
            <Button variant="primary" size="lg">
              Search
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-[var(--bg-canvas)] py-10">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 md:px-6 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <Card compact>
              <h2 className="text-sm font-semibold text-[var(--text-heading)]">Filters</h2>
              <div className="mt-4 space-y-4 text-sm text-[var(--text-secondary)]">
                <div>
                  <p className="font-medium text-[var(--text-heading)]">Category</p>
                  <div className="mt-2 space-y-1.5">
                    {['Cybersecurity', 'AI / ML', 'Data Analyst', 'Full Stack', 'Foundation'].map((cat) => (
                      <label key={cat} className="flex items-center gap-2">
                        <input type="checkbox" className="h-4 w-4 rounded border-[var(--border-strong)]" />
                        <span>{cat}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="font-medium text-[var(--text-heading)]">Level</p>
                  <div className="mt-2 space-y-1.5">
                    {['Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
                      <label key={lvl} className="flex items-center gap-2">
                        <input type="checkbox" className="h-4 w-4 rounded border-[var(--border-strong)]" />
                        <span>{lvl}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          </aside>

          <div className="lg:col-span-9">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-[var(--text-secondary)]">
                Showing {catalogCourses.length} courses
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {catalogCourses.map((course) => (
                <Link key={course.slug} href={`/courses/${course.slug}`}>
                  <Card compact interactive className="flex h-full flex-col justify-between overflow-hidden p-0">
                    <div>
                      <div className="flex aspect-video items-center justify-center bg-[var(--navy-800)]">
                        <Lock className="h-8 w-8 text-[var(--slate-300)]" />
                      </div>
                      <div className="p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          {course.category}
                        </p>
                        <h3 className="mt-1 line-clamp-2 text-base font-semibold text-[var(--text-heading)]">
                          {course.title}
                        </h3>
                        <p className="mt-1 text-sm text-[var(--text-secondary)]">{course.instructor}</p>
                        <p className="mt-2 text-xs text-[var(--text-muted)]">
                          {course.duration} · {course.level}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] px-4 py-3">
                      <span className="text-base font-semibold tabular-nums text-[var(--text-heading)]">
                        {course.pricePaise === 0 ? 'Free' : formatInrFromPaise(course.pricePaise)}
                      </span>
                      {course.compareAtPaise && (
                        <span className="text-xs tabular-nums text-[var(--text-muted)] line-through">
                          {formatInrFromPaise(course.compareAtPaise)}
                        </span>
                      )}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
