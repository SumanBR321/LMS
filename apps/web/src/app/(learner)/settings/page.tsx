'use client';

import { ActiveSessions } from '@/components/auth/ActiveSessions';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { DeleteAccount } from '@/components/auth/DeleteAccount';
import { EmailPreferences } from '@/components/auth/EmailPreferences';
import { useSession } from '@/components/auth/SessionProvider';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Card } from '@/components/ui/Card';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';

export default function SettingsPage() {
  const { user } = useSession();
  return (
    <DashboardShell title="Settings" navItems={LEARNER_NAV_ITEMS}>
      <div className="max-w-[640px] space-y-6">
        <Card>
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">Change Password</h2>
          <ChangePasswordForm />
        </Card>
        <Card>
          <ActiveSessions />
        </Card>
        {user?.role === 'learner' && (
          <>
            <Card>
              <EmailPreferences />
            </Card>
            <Card className="border-[#FECACA]">
              <DeleteAccount />
            </Card>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
