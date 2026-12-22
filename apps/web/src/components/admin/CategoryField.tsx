'use client';

import * as React from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { adminErrorMessage, createCategory, type Option } from '@/lib/admin-api';

/** Chooses a category, or adds a missing one without leaving the editor. */
export function CategoryField({
  categories,
  value,
  onChange,
  onAdded,
}: {
  categories: Option[];
  value: string;
  onChange: (id: string) => void;
  onAdded: (category: Option) => void;
}) {
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const add = async () => {
    setError(null);
    setSaving(true);
    try {
      const category = await createCategory(name);
      onAdded(category);
      onChange(category.id);
      setAdding(false);
      setName('');
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <Select label="Category" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">None</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      {adding ? (
        <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
          {error && <FormAlert message={error} className="" />}
          <Input
            label="New category"
            autoFocus
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              // This sits inside the course form, which Enter would otherwise save.
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (!saving && name.trim()) void add();
            }}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={saving}
              disabled={!name.trim()}
              onClick={() => void add()}
            >
              Add category
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => setAdding(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="link" size="sm" onClick={() => setAdding(true)}>
          Add a new category
        </Button>
      )}
    </div>
  );
}
