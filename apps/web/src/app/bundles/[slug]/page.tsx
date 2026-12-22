import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Award, ChevronRight, Layers, Lock } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSkeleton } from '@/components/layout/DetailSkeleton';
import { getBundle } from '@/lib/catalog';
import { formatDuration, formatPrice, individualTotal, plural } from '@/lib/catalog-format';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const bundle = await getBundle((await params).slug);
  if (!bundle) return { title: 'Bundle not found | JASKRON Learning Platform' };
  return {
    title: `${bundle.title} | JASKRON Learning Platform`,
    description: bundle.description ?? undefined,
  };
}

async function BundleContent({ params }: PageProps) {
  const { slug } = await params;
  const bundle = await getBundle(slug);
  if (!bundle) notFound();

  const total = individualTotal(bundle.courses);
  const savings = total - bundle.pricePaise;
  const duration = formatDuration(bundle.courses.reduce((sum, c) => sum + c.durationSec, 0));

  return (
    <>
      <section className="bg-[var(--navy-900)] py-12 text-[var(--white)]">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:grid lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--slate-300)]">
              <Link href="/" className="hover:text-[var(--white)] hover:underline">
                Home
              </Link>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <Link href="/bundles" className="hover:text-[var(--white)] hover:underline">
                Bundles
              </Link>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-[var(--white)]">{bundle.title}</span>
            </nav>

            <h1 className="mt-4 text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--white)]">
              {bundle.title}
            </h1>
            <p className="mt-3 max-w-[60ch] text-base leading-7 text-[var(--slate-300)]">
              {[plural(bundle.courses.length, 'course'), duration].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[var(--bg-surface)] py-10">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="space-y-8 lg:col-span-8">
            {bundle.description && (
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-heading)]">About this bundle</h2>
                <p className="mt-3 max-w-[70ch] whitespace-pre-line text-base leading-7 text-[var(--text-body)]">
                  {bundle.description}
                </p>
              </div>
            )}

            <div>
              <h2 className="text-xl font-semibold text-[var(--text-heading)]">
                Included courses ({bundle.courses.length})
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {bundle.courses.map((course) => (
                  <Link key={course.slug} href={`/courses/${course.slug}`}>
                    <Card compact interactive className="h-full">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {course.category?.name}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-[var(--text-heading)]">
                        {course.title}
                      </h3>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {[course.instructorName, formatDuration(course.durationSec)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>

            <Card>
              <h2 className="text-lg font-semibold text-[var(--text-heading)]">Price breakdown</h2>
              <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-sm">
                {bundle.courses.map((course) => (
                  <li key={course.slug} className="flex items-center justify-between py-2.5">
                    <span className="text-[var(--text-body)]">{course.title}</span>
                    <span className="tabular-nums text-[var(--text-secondary)]">
                      {formatPrice(course.pricePaise)}
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between py-2.5 font-medium">
                  <span className="text-[var(--text-secondary)]">Individual total</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {formatPrice(total)}
                  </span>
                </li>
                <li className="flex items-center justify-between py-2.5 font-semibold">
                  <span className="text-[var(--text-heading)]">Bundle price</span>
                  <span className="tabular-nums text-[var(--text-heading)]">
                    {formatPrice(bundle.pricePaise)}
                  </span>
                </li>
              </ul>
            </Card>
          </div>

          <aside className="mt-8 lg:sticky lg:top-24 lg:col-span-4 lg:-mt-24">
            <Card className="shadow-[var(--shadow-md)]">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-semibold tabular-nums text-[var(--text-heading)]">
                  {formatPrice(bundle.pricePaise)}
                </span>
                {savings > 0 && (
                  <Badge variant="success">Save {formatPrice(savings)}</Badge>
                )}
              </div>

              <div className="mt-5">
                <Link href={`/checkout/bundle/${bundle.slug}`} className="block">
                  <Button variant="primary" size="lg" className="w-full">
                    Buy bundle
                  </Button>
                </Link>
              </div>

              <ul className="mt-5 space-y-2.5 border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--text-body)]">
                <li className="flex items-center gap-2.5">
                  <Layers className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Access to {plural(bundle.courses.length, 'course')} once payment is confirmed</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Award className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Certificates for each completed course</span>
                </li>
              </ul>

              <p className="mt-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Pay securely via Razorpay (UPI, cards, net banking).</span>
              </p>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}

export default function BundleDetailPage({ params }: PageProps) {
  return (
    <PublicLayout>
      <Suspense fallback={<DetailSkeleton />}>
        <BundleContent params={params} />
      </Suspense>
    </PublicLayout>
  );
}
