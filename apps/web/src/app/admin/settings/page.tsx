'use client';

import * as React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function AdminSettingsPage() {
  const [saved, setSaved] = React.useState(false);

  return (
    <DashboardShell
      title="Platform Settings"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="max-w-[600px] space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Platform Settings</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Configure non-secret platform defaults. API keys and webhook secrets live exclusively in environment secret storage.
          </p>
        </div>

        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSaved(true);
            }}
            className="space-y-4"
          >
            <Input label="Platform name" defaultValue="JASKRON Learning Platform" required />
            <Input
              label="Support email"
              type="email"
              defaultValue="support@jaskronlearning.com"
              required
            />
            <Input
              label="Default GST (%)"
              type="number"
              defaultValue="18"
              helperText="Applied only when GST invoicing is enabled"
            />
            <Input
              label="Default completion threshold (%)"
              type="number"
              defaultValue="90"
            />

            {saved && (
              <p className="text-xs font-medium text-[#0A7C34]">Platform settings updated.</p>
            )}

            <Button type="submit" variant="primary" size="md">
              Save settings
            </Button>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}
