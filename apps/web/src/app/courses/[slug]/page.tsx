import { Suspense } from 'react';
import type { Metadata } from 'next';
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
import { DetailSkeleton } from '@/components/layout/DetailSkeleton';
import { getCourse } from '@/lib/catalog';
import { formatDuration, formatMonth, formatPrice, plural } from '@/lib/catalog-format';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const course = await getCourse((await params).slug);
  if (!course) return { title: 'Course not found | JASKRON Learning Platform' };
  return {
    title: `${course.title} | JASKRON Learning Platform`,
    description: course.summary ?? undefined,
  };
}

const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('');

async function CourseContent({ params }: PageProps) {
  const { slug } = await params;
  const course = await getCourse(slug);
  if (!course) notFound();

  const lessons = course.modules.flatMap((m) => m.lessons);
  const duration = formatDuration(course.durationSec);
  const videoDuration = formatDuration(
    lessons.filter((l) => l.type === 'video').reduce((sum, l) => sum + l.durationSec, 0),
  );
  const hasMaterials = course.materialCount > 0 || lessons.some((l) => l.type === 'document');
  const discountPct = course.compareAtPaise
    ? Math.floor(((course.compareAtPaise - course.pricePaise) / course.compareAtPaise) * 100)
    : 0;

  const includes = [
    videoDuration && { icon: PlayCircle, text: `${videoDuration} on-demand video` },
    hasMaterials && { icon: FileText, text: 'Downloadable notes and study materials' },
    course.certificateEnabled && { icon: Award, text: 'Course completion certificate' },
    {
      icon: Calendar,
      text: course.accessDays ? `${plural(course.accessDays, 'day')} of access` : 'Lifetime access',
    },
  ].filter((item) => typeof item === 'object');

  return (
    <>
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
              {course.category && (
                <>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <Link
                    href={`/courses?category=${encodeURIComponent(course.category.slug)}`}
                    className="text-[var(--white)] hover:underline"
                  >
                    {course.category.name}
                  </Link>
                </>
              )}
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
              {duration && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  {duration}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-4 w-4" aria-hidden="true" />
                {course.language}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Updated {formatMonth(course.updatedAt)}
              </span>
            </div>

            {course.instructorName && (
              <div className="mt-6 flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--navy-700)] text-xs font-semibold text-[var(--white)]"
                >
                  {initials(course.instructorName)}
                </div>
                <p className="text-sm font-medium text-[var(--white)]">
                  Taught by {course.instructorName}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-column content */}
      <section className="bg-[var(--bg-surface)] py-10">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Left 8 columns */}
          <div className="space-y-10 lg:col-span-8">
            {course.outcomes.length > 0 && (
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
            )}

            {course.requirements.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-heading)]">Requirements</h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-body)]">
                  {course.requirements.map((req) => (
                    <li key={req}>{req}</li>
                  ))}
                </ul>
              </div>
            )}

            {course.description && (
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-heading)]">Description</h2>
                <p className="mt-3 max-w-[70ch] whitespace-pre-line text-base leading-7 text-[var(--text-body)]">
                  {course.description}
                </p>
              </div>
            )}

            {course.modules.length > 0 && (
              <div>
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-semibold text-[var(--text-heading)]">Curriculum</h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {[plural(course.modules.length, 'module'), plural(lessons.length, 'lesson'), duration]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <CurriculumAccordion modules={course.modules} />
              </div>
            )}

            {course.bundles.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-heading)]">
                  Included in bundles
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {course.bundles.map((bundle) => (
                    <Link key={bundle.slug} href={`/bundles/${bundle.slug}`}>
                      <Card compact interactive>
                        <Badge variant="brand">Bundle</Badge>
                        <h3 className="mt-2 text-base font-semibold text-[var(--text-heading)]">
                          {bundle.title}
                        </h3>
                        {bundle.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                            {bundle.description}
                          </p>
                        )}
                        <p className="mt-3 text-base font-semibold tabular-nums text-[var(--text-heading)]">
                          {formatPrice(bundle.pricePaise)}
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
            <Card flush className="overflow-hidden shadow-[var(--shadow-md)]">
              <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-[var(--navy-800)] text-[var(--white)]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--white)] text-[var(--navy-900)]">
                  <PlayCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                {lessons.some((l) => l.isFreePreview) && (
                  <span className="text-xs font-medium text-[var(--slate-300)]">
                    Free preview available in curriculum
                  </span>
                )}
              </div>

              <div className="p-6">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-2xl font-semibold tabular-nums text-[var(--text-heading)]">
                    {formatPrice(course.pricePaise)}
                  </span>
                  {course.compareAtPaise && (
                    <span className="text-sm tabular-nums text-[var(--text-muted)] line-through">
                      {formatPrice(course.compareAtPaise)}
                    </span>
                  )}
                  {discountPct > 0 && <Badge variant="success">{discountPct}% off</Badge>}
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
                    {includes.map(({ icon: Icon, text }) => (
                      <li key={text} className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {course.pricePaise > 0 && (
                  <p className="mt-5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pay securely with UPI, cards or net banking via Razorpay.</span>
                  </p>
                )}
              </div>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}

export default function CourseDetailPage({ params }: PageProps) {
  return (
    <PublicLayout>
      <Suspense fallback={<DetailSkeleton />}>
        <CourseContent params={params} />
      </Suspense>
    </PublicLayout>
  );
}
