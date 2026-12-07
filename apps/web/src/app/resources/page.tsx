import { Download, FileText } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LEARNER_RESOURCES } from '@/lib/mock-learner';

export default function ResourcesPage() {
  return (
    <DashboardShell title="Resources" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Study Materials</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            All notes and downloadable files from your enrolled courses.
          </p>
        </div>

        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-[var(--border-subtle)]">
            {LEARNER_RESOURCES.map((res) => (
              <li key={res.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-heading)]">{res.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {res.course} · {res.size}
                    </p>
                  </div>
                </div>
                <Button variant="secondary" size="sm" leadingIcon={<Download className="h-3.5 w-3.5" />}>
                  Download
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </DashboardShell>
  );
}

