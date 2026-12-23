'use client';

import { ContactForm } from '@/components/admin/ContactForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { ActiveSessions } from '@/components/auth/ActiveSessions';
import { TwoFactor } from '@/components/auth/TwoFactor';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { AdminSettings } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { useApi } from '@/lib/use-api';

const RAZORPAY: Record<AdminSettings['connections']['razorpay'], [BadgeVariant, string]> = {
  live: ['success', 'Live'],
  test: ['warning', 'Test mode'],
  off: ['neutral', 'Not set up'],
};

function Connections({ connections }: { connections: AdminSettings['connections'] }) {
  const [variant, mode] = RAZORPAY[connections.razorpay];
  return (
    <dl className="mt-5 divide-y divide-[var(--border-subtle)] text-sm">
      <div className="flex items-start justify-between gap-4 pb-4">
        <div className="min-w-0">
          <dt className="font-medium text-[var(--text-heading)]">Razorpay</dt>
          <dd className="mt-1 text-xs text-[var(--text-secondary)]">
            Webhook address to enter in the Razorpay dashboard:
            <span className="mt-1 block font-mono break-all text-[var(--text-heading)]">
              {connections.webhookUrl}
            </span>
          </dd>
        </div>
        <Badge variant={variant} className="shrink-0">
          {mode}
        </Badge>
      </div>
      <div className="flex items-start justify-between gap-4 pt-4">
        <div className="min-w-0">
          <dt className="font-medium text-[var(--text-heading)]">Email</dt>
          <dd className="mt-1 text-xs break-words text-[var(--text-secondary)]">
            {connections.email
              ? `Sent from ${connections.emailFrom}`
              : 'Students cannot verify their address or reset a password until this is set up.'}
          </dd>
        </div>
        <Badge variant={connections.email ? 'success' : 'neutral'} className="shrink-0">
          {connections.email ? 'Set up' : 'Not set up'}
        </Badge>
      </div>
    </dl>
  );
}

export default function AdminSettingsPage() {
  const { data, error, reload } = useApi<AdminSettings>('/admin/settings');
  return (
    <DashboardShell title="Settings" navItems={ADMIN_NAV_ITEMS}>
      <div className="max-w-[720px] space-y-6">
        <PageHeader
          title="Settings"
          description="Contact details for the website, connected services and your own login."
        />
        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : (
          <>
            <Card>
              <h3 className="text-lg font-semibold text-[var(--text-heading)]">Contact details</h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Shown on the contact page. The email and address also appear on receipts. Leave a
                field empty to hide it.
              </p>
              <ContactForm contact={data.contact} />
            </Card>
            <Card>
              <h3 className="text-lg font-semibold text-[var(--text-heading)]">Connected services</h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Keys and passwords are kept on the server and cannot be seen or changed here.
              </p>
              <Connections connections={data.connections} />
            </Card>
          </>
        )}
        <Card>
          <TwoFactor />
        </Card>
        <Card>
          <h3 className="text-lg font-semibold text-[var(--text-heading)]">Your password</h3>
          <ChangePasswordForm />
        </Card>
        <Card>
          <ActiveSessions />
        </Card>
      </div>
    </DashboardShell>
  );
}
