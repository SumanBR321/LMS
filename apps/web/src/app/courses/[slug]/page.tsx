import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Check,
  Clock,
  Globe,
  BarChart,
  Calendar,
  PlayCircle,
  Lock,
  Award,
  FileText,
  ChevronRight,
} from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CurriculumAccordion } from '@/components/course/CurriculumAccordion';
import { formatInrFromPaise } from '@jaskron/shared';
import { COURSES, getBundlesForCourse, getCourseBySlug } from '@/lib/mock-catalog';

export function generateStaticParams() {
  return COURSES.map((course) => ({ slug: course.slug }));
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = getCourseBySlug(slug);
  if (!course) notFound();

  const totalLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const discountPct =
    course.compareAtPaise && course.compareAtPaise > course.pricePaise
      ? Math.round(((course.compareAtPaise - course.pricePaise) / course.compareAtPaise) * 100)
      : null;
  const relatedBundles = getBundlesForCourse(course.slug);

  return (
    <PublicLayout>
      {/* Top dark band */}
      <section className="bg-[var(--navy-900)] py-12 text-[var(--white)]">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:grid lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--slate-300)]">
              <Link href="/" className="hover:text-[var(--white)] hover:underline">
                Home
              </Link>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <Link href="/courses" className="hover:text-[var(--white)] hover:underline">
                Courses
              </Link>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-[var(--white)]">{course.category}</span>
            </nav>

            <h1 className="mt-4 text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--white)]">
              {course.title}
            </h1>
            <p className="mt-3 max-w-[60ch] text-base leading-7 text-[var(--slate-300)]">
              {course.summary}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-[var(--slate-300)]">
              <span className="inline-flex items-center gap-1.5">
                <BarChart className="h-4 w-4" aria-hidden="true" />
                {course.level}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" aria-hidden="true" />
                {course.duration}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-4 w-4" aria-hidden="true" />
                {course.language}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Updated {course.lastUpdated}
              </span>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--navy-700)] text-xs font-semibold text-[var(--white)]">
                {course.instructor
                  .split(' ')
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')}
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--white)]">{course.instructor}</p>
                <p className="text-xs text-[var(--slate-400)]">{course.instructorRole}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-column content */}
      <section className="bg-[var(--bg-surface)] py-10">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Left 8 columns */}
          <div className="space-y-10 lg:col-span-8">
            <Card>
              <h2 className="text-xl font-semibold text-[var(--text-heading)]">
                What you&apos;ll learn
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {course.outcomes.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[var(--text-body)]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0A7C34]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <div>
              <h2 className="text-xl font-semibold text-[var(--text-heading)]">Requirements</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-body)]">
                {course.requirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xl font-semibold text-[var(--text-heading)]">Description</h2>
              <p className="mt-3 max-w-[70ch] text-base leading-7 text-[var(--text-body)]">
                {course.description}
              </p>
            </div>

            <div>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-semibold text-[var(--text-heading)]">Curriculum</h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  {course.modules.length} modules · {totalLessons} lessons · {course.duration}
                </p>
              </div>
              <CurriculumAccordion modules={course.modules} />
            </div>

            <Card>
              <h2 className="text-xl font-semibold text-[var(--text-heading)]">Instructor</h2>
              <div className="mt-4 flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--slate-200)] text-base font-semibold text-[var(--navy-800)]">
                  {course.instructor
                    .split(' ')
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join('')}
                </div>
                <div>
                  <p className="text-base font-semibold text-[var(--text-heading)]">
                    {course.instructor}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">{course.instructorRole}</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-body)]">
                    {course.instructorBio}
                  </p>
                </div>
              </div>
            </Card>

            {relatedBundles.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-heading)]">
                  Included in bundles
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {relatedBundles.map((bundle) => (
                    <Link key={bundle.slug} href={`/bundles/${bundle.slug}`}>
                      <Card compact interactive>
                        <Badge variant="brand">Bundle</Badge>
                        <h3 className="mt-2 text-base font-semibold text-[var(--text-heading)]">
                          {bundle.title}
                        </h3>
                        <p className="mt-1 text-sm text-[var(--text-secondary)]">{bundle.summary}</p>
                        <p className="mt-3 text-base font-semibold tabular-nums text-[var(--text-heading)]">
                          {formatInrFromPaise(bundle.pricePaise)}
                        </p>
                      </Card>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 4 columns: sticky purchase card */}
          <aside className="mt-8 lg:sticky lg:top-24 lg:col-span-4 lg:-mt-28">
            <Card className="overflow-hidden p-0 shadow-[var(--shadow-md)]">
              <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-[var(--navy-800)] text-[var(--white)]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--white)] text-[var(--navy-900)]">
                  <PlayCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                <span className="text-xs font-medium text-[var(--slate-300)]">
                  Free preview available in curriculum
                </span>
              </div>

              <div className="p-6">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-2xl font-semibold tabular-nums text-[var(--text-heading)]">
                    {course.pricePaise === 0 ? 'Free' : formatInrFromPaise(course.pricePaise)}
                  </span>
                  {course.compareAtPaise && (
                    <span className="text-sm tabular-nums text-[var(--text-muted)] line-through">
                      {formatInrFromPaise(course.compareAtPaise)}
                    </span>
                  )}
                  {discountPct && <Badge variant="success">{discountPct}% off</Badge>}
                </div>

                <div className="mt-5 space-y-3">
                  <Link href={`/checkout/course/${course.slug}`} className="block">
                    <Button variant="primary" size="lg" className="w-full">
                      {course.pricePaise === 0 ? 'Enroll for free' : 'Buy now'}
                    </Button>
                  </Link>
                </div>

                <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    This course includes
                  </p>
                  <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-body)]">
                    <li className="flex items-center gap-2.5">
                      <PlayCircle className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                      <span>{course.duration} on-demand video</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <FileText className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                      <span>Downloadable notes &amp; study materials</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Award className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                      <span>Course completion certificate</span>
                    </li>
                  </ul>
                </div>

                <p className="mt-5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Pay securely with UPI, cards or net banking via Razorpay.</span>
                </p>
              </div>
            </Card>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}
