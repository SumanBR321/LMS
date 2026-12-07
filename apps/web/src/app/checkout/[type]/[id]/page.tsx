import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CheckoutLayout } from '@/components/layout/CheckoutLayout';
import { CheckoutClient } from '@/components/checkout/CheckoutClient';
import { getBundleBySlug, getCourseBySlug } from '@/lib/mock-catalog';

async function CheckoutLoader({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;

  if (type === 'course') {
    const course = getCourseBySlug(id);
    if (!course) notFound();
    return (
      <CheckoutClient
        item={{
          itemType: 'course',
          slug: course.slug,
          title: course.title,
          pricePaise: course.pricePaise,
        }}
      />
    );
  }

  if (type === 'bundle') {
    const bundle = getBundleBySlug(id);
    if (!bundle) notFound();
    const includedCourses = bundle.courseSlugs
      .map(getCourseBySlug)
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .map((c) => c.title);

    return (
      <CheckoutClient
        item={{
          itemType: 'bundle',
          slug: bundle.slug,
          title: bundle.title,
          pricePaise: bundle.pricePaise,
          includedCourses,
        }}
      />
    );
  }

  notFound();
}

export default function CheckoutPage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  return (
    <CheckoutLayout>
      <Suspense
        fallback={
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)] lg:col-span-7" />
            <div className="h-64 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)] lg:col-span-5" />
          </div>
        }
      >
        <CheckoutLoader params={params} />
      </Suspense>
    </CheckoutLayout>
  );
}
