'use client';

import * as React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ActiveSessions } from '@/components/auth/ActiveSessions';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';

export default function SettingsPage() {
  const [emailNotices, setEmailNotices] = React.useState(true);
  const [sessionReminders, setSessionReminders] = React.useState(true);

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

        <Card>
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">Notifications</h2>
          <div className="mt-4 space-y-3 text-sm text-[var(--text-body)]">
            <label className="flex items-center justify-between gap-4">
              <span>Course announcements &amp; receipts</span>
              <input
                type="checkbox"
                checked={emailNotices}
                onChange={(e) => setEmailNotices(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)]"
              />
            </label>
            <label className="flex items-center justify-between gap-4">
              <span>Live session reminders (24h &amp; 1h before start)</span>
              <input
                type="checkbox"
                checked={sessionReminders}
                onChange={(e) => setSessionReminders(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)]"
              />
            </label>
          </div>
        </Card>

        <Card className="border-[#FECACA]">
          <h2 className="text-lg font-semibold text-[#7F1D1D]">Delete Account</h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Request permanent deletion of your personal data (statutory payment records may be retained as required by law).
          </p>
          <div className="mt-4">
            <Button variant="destructive" size="md">
              Request account deletion
            </Button>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}

