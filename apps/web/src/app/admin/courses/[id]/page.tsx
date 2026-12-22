import { Suspense } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { CourseEditor } from '@/components/admin/CourseEditor';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function EditorLoader({ params }: PageProps) {
  const { id } = await params;
  return <CourseEditor id={id} />;
}

export default function AdminEditCoursePage({ params }: PageProps) {
  return (
    <DashboardShell title="Edit Course" navItems={ADMIN_NAV_ITEMS}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <EditorLoader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
