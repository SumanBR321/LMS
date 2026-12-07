import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { QuizRunnerClient } from '@/components/learner/QuizRunnerClient';
import { ASSESSMENTS } from '@/lib/mock-learner';

async function AssessmentLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const quiz = ASSESSMENTS.find((a) => a.id === id);
  if (!quiz) notFound();
  return <QuizRunnerClient quiz={quiz} />;
}

export default function AssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <DashboardShell title="Assessment" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <AssessmentLoader params={params} />
      </Suspense>
    </DashboardShell>
  );
}

