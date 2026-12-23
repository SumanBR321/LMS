import { Suspense } from 'react';
import { BundleEditor } from '@/components/admin/BundleEditor';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function Loader({ params }: PageProps) {
  const { id } = await params;
  return <BundleEditor id={id} />;
}

export default function AdminBundlePage({ params }: PageProps) {
  return (
    <DashboardShell title="Edit Bundle" navItems={ADMIN_NAV_ITEMS}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <Loader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
