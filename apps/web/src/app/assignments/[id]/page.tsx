import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { AssignmentDetailClient } from '@/components/learner/AssignmentDetailClient';
import { ASSIGNMENTS } from '@/lib/mock-learner';

async function AssignmentDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const item = ASSIGNMENTS.find((a) => a.id === id);
  if (!item) notFound();
  return <AssignmentDetailClient item={item} />;
}

export default function AssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <DashboardShell title="Assignment Detail" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <AssignmentDetailLoader params={params} />
      </Suspense>
    </DashboardShell>
  );
}

