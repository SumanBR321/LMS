import { Suspense } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { OrderReceiptView } from '@/components/learner/OrderReceiptView';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function Loader({ params }: PageProps) {
  const { id } = await params;
  return <OrderReceiptView id={id} />;
}

export default function OrderPage({ params }: PageProps) {
  return (
    <DashboardShell title="Receipt" navItems={LEARNER_NAV_ITEMS}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <Loader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
