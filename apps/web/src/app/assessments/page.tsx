import Link from 'next/link';
import { Clock } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ASSESSMENTS } from '@/lib/mock-learner';

export default function AssessmentsPage() {
  return (
    <DashboardShell title="Assessments" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Assessments &amp; Quizzes</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Complete required checkpoints to qualify for course certificates.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {ASSESSMENTS.map((quiz) => (
            <Card key={quiz.id} compact className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {quiz.courseTitle}
                  </span>
                  <Badge variant={quiz.status === 'completed' ? 'success' : 'info'}>
                    {quiz.status === 'completed' ? `Score ${quiz.scorePct}%` : 'Available'}
                  </Badge>
                </div>
                <h3 className="mt-2 text-base font-semibold text-[var(--text-heading)]">
                  {quiz.title}
                </h3>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {quiz.questions.length} questions · {quiz.durationMin} min
                  </span>
                </p>
              </div>
              <div className="mt-5 pt-2">
                <Link href={`/assessments/${quiz.id}`}>
                  <Button variant={quiz.status === 'available' ? 'primary' : 'secondary'} size="md" className="w-full">
                    {quiz.status === 'available' ? 'Start assessment' : 'Retake / Review'}
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}

