'use client';

import * as React from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { useSession } from '@/components/auth/SessionProvider';
import { Checkbox } from '@/components/ui/Field';
import {
  authErrorMessage,
  savePreferences,
  type EmailPreferences as Preferences,
} from '@/lib/auth-api';

const CHOICES: [key: keyof Preferences, label: string][] = [
  ['announcementEmails', 'Email me announcements'],
  ['sessionEmails', 'Email me about live sessions'],
];

/** Saves as soon as something is changed. */
export function EmailPreferences() {
  const { user, updateUser } = useSession();
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const change = async (wanted: Partial<Preferences>) => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      updateUser(await savePreferences(wanted));
      setSaved(true);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <h2 className="text-lg font-semibold text-[var(--text-heading)]">Emails</h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        Everything always appears under Notifications. Emails about your account and your orders
        cannot be turned off.
      </p>
      <div className="mt-4 space-y-3">
        {CHOICES.map(([key, label]) => (
          <Checkbox
            key={key}
            label={label}
            checked={user?.[key] ?? true}
            disabled={saving}
            onChange={(e) => void change({ [key]: e.target.checked })}
          />
        ))}
      </div>
      {error && <FormAlert message={error} className="mt-4" />}
      <p role="status" className="mt-2 text-xs font-medium text-[#0A7C34]">
        {saved && 'Saved.'}
      </p>
    </>
  );
}
