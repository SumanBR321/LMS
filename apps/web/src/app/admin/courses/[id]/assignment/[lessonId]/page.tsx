import { Suspense } from 'react';
import { AssignmentEditor } from '@/components/admin/AssignmentEditor';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

interface PageProps {
  params: Promise<{ id: string; lessonId: string }>;
}

async function Loader({ params }: PageProps) {
  const { id, lessonId } = await params;
  return <AssignmentEditor courseId={id} lessonId={lessonId} />;
}

export default function AdminAssignmentPage({ params }: PageProps) {
  return (
    <DashboardShell title="Edit Assignment" navItems={ADMIN_NAV_ITEMS}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <Loader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
