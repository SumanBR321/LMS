'use client';

import * as React from 'react';
import { Notice } from '@/components/admin/PageHeader';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { adminErrorMessage, saveContact } from '@/lib/admin-api';
import type { ContactDetails } from '@/lib/catalog';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

const toForm = (c: ContactDetails) => ({
  supportEmail: c.supportEmail ?? '',
  supportPhone: c.supportPhone ?? '',
  supportHours: c.supportHours ?? '',
  address: c.address ?? '',
});

/** The public contact details. Empty ones are left out on the website. */
export function ContactForm({ contact }: { contact: ContactDetails }) {
  const [saved, setSaved] = React.useState(() => toForm(contact));
  const [form, setForm] = React.useState(saved);
  const [saving, setSaving] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== saved[k]);
  useUnsavedWarning(dirty);

  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDone(false);
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    },
  });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const next = toForm(
        await saveContact({
          supportEmail: form.supportEmail.trim() || null,
          supportPhone: form.supportPhone.trim() || null,
          supportHours: form.supportHours.trim() || null,
          address: form.address.trim() || null,
        }),
      );
      setSaved(next);
      setForm(next);
      setDone(true);
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="mt-5 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Support email" type="email" maxLength={200} {...bind('supportEmail')} />
        <Input label="Support phone" type="tel" maxLength={25} {...bind('supportPhone')} />
      </div>
      <Input
        label="Working hours"
        maxLength={100}
        placeholder="Monday to Saturday, 9:30 AM to 6:30 PM"
        {...bind('supportHours')}
      />
      <Textarea label="Office address" rows={3} maxLength={300} {...bind('address')} />
      {error && <FormAlert message={error} className="" />}
      {done && <Notice>Saved. The contact page shows the change within five minutes.</Notice>}
      <Button type="submit" variant="primary" size="md" loading={saving} disabled={!dirty}>
        Save changes
      </Button>
    </form>
  );
}
