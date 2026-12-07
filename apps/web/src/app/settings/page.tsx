'use client';

import * as React from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export default function SettingsPage() {
  const [sessions, setSessions] = React.useState([
    { id: 's1', device: 'Chrome on Windows 11', location: 'Bengaluru, IN', current: true },
    { id: 's2', device: 'Mobile Safari on iOS', location: 'Bengaluru, IN', current: false },
  ]);
  const [emailNotices, setEmailNotices] = React.useState(true);
  const [sessionReminders, setSessionReminders] = React.useState(true);
  const [pwSaved, setPwSaved] = React.useState(false);

  return (
    <DashboardShell title="Settings" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="max-w-[640px] space-y-6">
        <Card>
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">Change Password</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPwSaved(true);
            }}
            className="mt-4 space-y-4"
          >
            <PasswordInput label="Current password" name="currentPassword" required />
            <PasswordInput
              label="New password"
              name="newPassword"
              required
              showStrength
              helperText="Minimum 10 characters"
            />
            {pwSaved && (
              <p className="text-xs font-medium text-[#0A7C34]">Password updated successfully.</p>
            )}
            <Button type="submit" variant="primary" size="md">
              Update password
            </Button>
          </form>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[var(--text-heading)]">Active Sessions</h2>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSessions((prev) => prev.filter((s) => s.current))}
            >
              Log out other devices
            </Button>
          </div>
          <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="flex items-center gap-3">
                  {s.device.includes('Mobile') ? (
                    <Smartphone className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                  ) : (
                    <Monitor className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                  )}
                  <div>
                    <p className="font-medium text-[var(--text-heading)]">{s.device}</p>
                    <p className="text-xs text-[var(--text-muted)]">{s.location}</p>
                  </div>
                </div>
                {s.current ? (
                  <Badge variant="success">Current</Badge>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSessions((prev) => prev.filter((item) => item.id !== s.id))}
                  >
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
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

