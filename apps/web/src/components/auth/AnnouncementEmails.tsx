'use client';

import * as React from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { useSession } from '@/components/auth/SessionProvider';
import { Checkbox } from '@/components/ui/Field';
import { authErrorMessage, saveAnnouncementEmails } from '@/lib/auth-api';

/** Saves as soon as it is changed. */
export function AnnouncementEmails() {
  const { user, updateUser } = useSession();
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const change = async (wanted: boolean) => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      updateUser(await saveAnnouncementEmails(wanted));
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
      <div className="mt-4">
        <Checkbox
          label="Email me announcements"
          helperText="They always appear under Notifications. Emails about your password and account cannot be turned off."
          checked={user?.announcementEmails ?? true}
          disabled={saving}
          onChange={(e) => void change(e.target.checked)}
        />
      </div>
      {error && <FormAlert message={error} className="mt-4" />}
      <p role="status" className="mt-2 text-xs font-medium text-[#0A7C34]">
        {saved && 'Saved.'}
      </p>
    </>
  );
}
