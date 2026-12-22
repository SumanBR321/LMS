'use client';

import * as React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FormAlert } from '@/components/auth/FormAlert';
import { useSession } from '@/components/auth/SessionProvider';
import { authErrorMessage, updateProfile } from '@/lib/auth-api';

export default function ProfilePage() {
  const { user, updateUser } = useSession();
  const [fullName, setFullName] = React.useState(user?.fullName ?? '');
  const [mobile, setMobile] = React.useState(user?.phone ?? '');
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSubmitting(true);
    try {
      updateUser(await updateProfile({ fullName: fullName.trim(), phone: mobile }));
      setSaved(true);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell title="Profile" navItems={LEARNER_NAV_ITEMS}>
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
              value={user?.email ?? ''}
              readOnly
              helperText={user?.emailVerifiedAt ? 'Verified' : 'Not verified yet'}
            />
            <Input
              label="Mobile number"
              name="mobile"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{10}"
              title="10-digit mobile number"
              required
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                setSaved(false);
              }}
            />

            {error && <FormAlert message={error} className="" />}
            {saved && (
              <p className="text-xs font-medium text-[#0A7C34]">Profile changes saved.</p>
            )}

            <Button type="submit" variant="primary" size="md" loading={submitting}>
              Save changes
            </Button>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}

