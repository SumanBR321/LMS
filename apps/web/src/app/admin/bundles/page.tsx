import { Plus } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { BUNDLES } from '@/lib/mock-catalog';
import { formatInrFromPaise } from '@jaskron/shared';

export default function AdminBundlesPage() {
  return (
    <DashboardShell
      title="Bundles"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Bundle Management</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Package multiple courses at a bundled price.
            </p>
          </div>
          <Button variant="primary" size="md" leadingIcon={<Plus className="h-4 w-4" />}>
            Create Bundle
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {BUNDLES.map((b) => (
            <Card key={b.slug} compact className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="success">Published</Badge>
                  <span className="text-sm font-semibold tabular-nums text-[var(--text-heading)]">
                    {formatInrFromPaise(b.pricePaise)}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[var(--text-heading)]">
                  {b.title}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{b.summary}</p>
                <p className="mt-3 text-xs text-[var(--text-muted)]">
                  {b.courseSlugs.length} included courses
                </p>
              </div>
              <div className="mt-4 flex justify-end border-t border-[var(--border-subtle)] pt-3">
                <Button variant="secondary" size="sm">
                  Edit bundle
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
