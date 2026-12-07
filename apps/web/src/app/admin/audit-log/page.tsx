import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { ADMIN_AUDIT_LOGS } from '@/lib/mock-admin';

export default function AdminAuditLogPage() {
  return (
    <DashboardShell
      title="Audit Log"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Audit Log</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Read-only, append-only record of sensitive administrative and financial actions.
          </p>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Target</th>
                  <th className="px-5 py-3">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {ADMIN_AUDIT_LOGS.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 text-xs text-[var(--text-secondary)]">
                      {log.timestamp}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-body)]">{log.actor}</td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[var(--text-heading)]">
                      {log.action}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-body)]">{log.target}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                      {log.ip}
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
