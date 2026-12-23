import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { CheckoutLayout } from '@/components/layout/CheckoutLayout';
import { CheckoutClient } from '@/components/checkout/CheckoutClient';
import { getBundle, getCourse } from '@/lib/catalog';

async function CheckoutLoader({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;

  if (type === 'course') {
    const course = await getCourse(id);
    if (!course) notFound();
    // Free courses are joined from their own page; there is nothing to pay.
    if (course.pricePaise === 0) redirect(`/courses/${course.slug}`);
    return (
      <CheckoutClient
        item={{
          itemType: 'course',
          id: course.id,
          slug: course.slug,
          title: course.title,
          pricePaise: course.pricePaise,
        }}
      />
    );
  }

  if (type === 'bundle') {
    const bundle = await getBundle(id);
    if (!bundle) notFound();
    return (
      <CheckoutClient
        item={{
          itemType: 'bundle',
          id: bundle.id,
          slug: bundle.slug,
          title: bundle.title,
          pricePaise: bundle.pricePaise,
          includedCourses: bundle.courses.map((c) => c.title),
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
