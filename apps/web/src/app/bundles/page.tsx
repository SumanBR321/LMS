import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Layers } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { BundleCard } from '@/components/course/BundleCard';
import { EmptyState } from '@/components/ui/Feedback';
import { getBundles } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Course Bundles | JASKRON Learning Platform',
  description: 'Learning tracks that combine several courses at one price.',
};

async function BundleList() {
  const bundles = await getBundles();
  if (bundles.length === 0) {
    return (
      <EmptyState
        icon={<Layers className="h-8 w-8" aria-hidden="true" />}
        title="No bundles here yet"
        description="New bundles will appear here once they are published."
      />
    );
  }
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {bundles.map((bundle) => (
        <BundleCard key={bundle.id} bundle={bundle} />
      ))}
    </div>
  );
}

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
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <Suspense
            fallback={
              <div className="h-80 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)]" />
            }
          >
            <BundleList />
          </Suspense>
        </div>
      </section>
    </PublicLayout>
  );
}
