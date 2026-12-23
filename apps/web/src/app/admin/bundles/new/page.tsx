'use client';

import { CreateByTitle } from '@/components/admin/CreateByTitle';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { createBundle } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

export default function AdminNewBundlePage() {
  return (
    <DashboardShell title="New Bundle" navItems={ADMIN_NAV_ITEMS}>
      <CreateByTitle
        noun="bundle"
        listHref="/admin/bundles"
        placeholder="e.g. Security Career Track"
        create={createBundle}
      />
    </DashboardShell>
  );
}
