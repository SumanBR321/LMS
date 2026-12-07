import { Upload } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CONTENT_LIBRARY_ITEMS } from '@/lib/mock-admin';

export default function AdminLibraryPage() {
  return (
    <DashboardShell
      title="Content Library"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Content Library</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Manage uploaded videos and study materials across courses.
            </p>
          </div>
          <Button variant="primary" size="md" leadingIcon={<Upload className="h-4 w-4" />}>
            Upload Asset
          </Button>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Asset</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Duration / Size</th>
                  <th className="px-5 py-3">Uploaded</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {CONTENT_LIBRARY_ITEMS.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-heading)]">
                      {item.title}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{item.kind}</td>
                    <td className="px-5 py-3.5 tabular-nums text-[var(--text-secondary)]">
                      {item.durationOrSize}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{item.uploadedAt}</td>
                    <td className="px-5 py-3.5">
                      <Badge variant={item.status === 'ready' ? 'success' : 'warning'} className="capitalize">
                        {item.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
