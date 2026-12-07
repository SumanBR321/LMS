import { Plus } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ADMIN_COUPONS } from '@/lib/mock-admin';

export default function AdminPricingPage() {
  return (
    <DashboardShell
      title="Pricing & Coupons"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
              Coupons &amp; Discounts
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Manage coupon codes, usage caps, and expiry dates. All discounts are validated server-side.
            </p>
          </div>
          <Button variant="primary" size="md" leadingIcon={<Plus className="h-4 w-4" />}>
            Create Coupon
          </Button>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Value</th>
                  <th className="px-5 py-3">Redemptions</th>
                  <th className="px-5 py-3">Valid Until</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {ADMIN_COUPONS.map((c) => (
                  <tr key={c.code} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[var(--text-heading)]">
                      {c.code}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{c.type}</td>
                    <td className="px-5 py-3.5 font-medium tabular-nums text-[var(--text-heading)]">
                      {c.value}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-[var(--text-secondary)]">
                      {c.redemptions}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{c.validUntil}</td>
                    <td className="px-5 py-3.5">
                      <Badge variant={c.active ? 'success' : 'neutral'}>
                        {c.active ? 'Active' : 'Expired'}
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
