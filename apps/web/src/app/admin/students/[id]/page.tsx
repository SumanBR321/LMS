import { Suspense } from 'react';
import { StudentDetail } from '@/components/admin/StudentDetail';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function Loader({ params }: PageProps) {
  const { id } = await params;
  return <StudentDetail id={id} />;
}

export default function AdminStudentPage({ params }: PageProps) {
  return (
    <DashboardShell title="Student" navItems={ADMIN_NAV_ITEMS}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <Loader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
