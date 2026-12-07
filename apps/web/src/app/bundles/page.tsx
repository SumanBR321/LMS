import Link from 'next/link';
import { Check, Layers } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatInrFromPaise } from '@jaskron/shared';
import { BUNDLES, getCourseBySlug } from '@/lib/mock-catalog';

export default function BundlesPage() {
  return (
    <PublicLayout>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] py-10">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <h1 className="text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
            Course Bundles
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Curated multi-course learning tracks at bundled pricing with automatic enrollment in every included course.
          </p>
        </div>
      </section>

      <section className="bg-[var(--bg-canvas)] py-10">
        <div className="mx-auto grid max-w-[1200px] gap-6 px-4 md:grid-cols-2 md:px-6">
          {BUNDLES.map((bundle) => {
            const includedCourses = bundle.courseSlugs
              .map(getCourseBySlug)
              .filter((c): c is NonNullable<typeof c> => Boolean(c));
            const individualTotal = includedCourses.reduce((sum, c) => sum + c.pricePaise, 0);
            const savings = Math.max(0, individualTotal - bundle.pricePaise);

            return (
              <Card key={bundle.slug} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="brand" icon={<Layers className="h-3 w-3" />}>
                      {includedCourses.length} Courses
                    </Badge>
                    {savings > 0 && (
                      <Badge variant="success">Save {formatInrFromPaise(savings)}</Badge>
                    )}
                  </div>
                  <h2 className="mt-4 text-xl font-semibold text-[var(--text-heading)]">
                    {bundle.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                    {bundle.summary}
                  </p>

                  <ul className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4">
                    {includedCourses.map((course) => (
                      <li key={course.slug} className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2 text-[var(--text-body)]">
                          <Check className="h-4 w-4 shrink-0 text-[#0A7C34]" aria-hidden="true" />
                          <span>{course.title}</span>
                        </span>
                        <span className="text-xs tabular-nums text-[var(--text-muted)]">
                          {course.pricePaise === 0 ? 'Free' : formatInrFromPaise(course.pricePaise)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                  <div>
                    <p className="text-xl font-semibold tabular-nums text-[var(--text-heading)]">
                      {formatInrFromPaise(bundle.pricePaise)}
                    </p>
                    {individualTotal > bundle.pricePaise && (
                      <p className="text-xs tabular-nums text-[var(--text-muted)] line-through">
                        {formatInrFromPaise(individualTotal)} individually
                      </p>
                    )}
                  </div>
                  <Link href={`/bundles/${bundle.slug}`}>
                    <Button variant="primary" size="md">
                      View Bundle
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
}
