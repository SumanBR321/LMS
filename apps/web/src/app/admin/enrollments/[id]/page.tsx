import { Suspense } from 'react';
import { EnrollmentProgressView } from '@/components/admin/EnrollmentProgressView';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function Loader({ params }: PageProps) {
  const { id } = await params;
  return <EnrollmentProgressView id={id} />;
}

export default function AdminEnrollmentPage({ params }: PageProps) {
  return (
    <DashboardShell title="Progress" navItems={ADMIN_NAV_ITEMS}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <Loader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
