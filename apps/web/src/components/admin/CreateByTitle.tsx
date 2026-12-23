'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { BackLink } from '@/components/admin/PageHeader';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { adminErrorMessage } from '@/lib/admin-api';

/** Starts a draft course or bundle from its title, then opens its editor. */
export function CreateByTitle({
  noun,
  listHref,
  placeholder,
  create,
}: {
  noun: 'course' | 'bundle';
  listHref: string;
  placeholder: string;
  create: (title: string) => Promise<string>;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      router.push(`${listHref}/${await create(title)}`);
    } catch (err) {
      setError(adminErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <BackLink href={listHref}>{`Back to ${noun}s`}</BackLink>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Create {noun}</h2>
      </div>
      <Card className="max-w-[640px]">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <FormAlert message={error} className="" />}
          <Input
            label={noun === 'course' ? 'Course title' : 'Bundle title'}
            name="title"
            required
            minLength={2}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={placeholder}
            helperText={`You can change this later. The ${noun} starts as a draft that only administrators see.`}
          />
          <Button type="submit" variant="primary" size="md" loading={saving}>
            Create draft
          </Button>
        </form>
      </Card>
    </div>
  );
}
