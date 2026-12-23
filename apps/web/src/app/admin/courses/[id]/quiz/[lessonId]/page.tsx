import { Suspense } from 'react';
import { QuizEditor } from '@/components/admin/QuizEditor';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

interface PageProps {
  params: Promise<{ id: string; lessonId: string }>;
}

async function Loader({ params }: PageProps) {
  const { id, lessonId } = await params;
  return <QuizEditor courseId={id} lessonId={lessonId} />;
}

export default function AdminQuizPage({ params }: PageProps) {
  return (
    <DashboardShell title="Edit Quiz" navItems={ADMIN_NAV_ITEMS}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <Loader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
