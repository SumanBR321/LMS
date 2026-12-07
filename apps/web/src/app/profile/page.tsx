'use client';

import * as React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function ProfilePage() {
  const [fullName, setFullName] = React.useState('Jeethendra Reddy');
  const [email] = React.useState('learner@example.com');
  const [mobile, setMobile] = React.useState('9876543210');
  const [saved, setSaved] = React.useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaved(true);
  };

  return (
    <DashboardShell title="Profile" navItems={LEARNER_NAV_ITEMS} userName={fullName}>
      <div className="max-w-[560px] space-y-6">
        <Card>
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">Personal Information</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Your name appears on issued completion certificates.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Full name"
              name="fullName"
              required
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setSaved(false);
              }}
            />
            <Input
              label="Email address"
              name="email"
              type="email"
              value={email}
              readOnly
              helperText="Changing email requires re-verification."
            />
            <Input
              label="Mobile number"
              name="mobile"
              type="tel"
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                setSaved(false);
              }}
            />

            {saved && (
              <p className="text-xs font-medium text-[#0A7C34]">Profile changes saved.</p>
            )}

            <Button type="submit" variant="primary" size="md">
              Save changes
            </Button>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}

