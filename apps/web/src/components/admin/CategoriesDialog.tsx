'use client';

import * as React from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Feedback';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  createCategory,
  deleteCategory,
  renameCategory,
  type Category,
} from '@/lib/admin-api';
import { plural } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';

/** Adds, renames and deletes course categories. */
export function CategoriesDialog({ onClose }: { onClose: () => void }) {
  const { data, error, reload } = useApi<{ categories: Category[] }>('/admin/categories');
  const [editing, setEditing] = React.useState<{ id: string; name: string } | null>(null);
  const [name, setName] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      setEditing(null);
      reload();
      return true;
    } catch (err) {
      setProblem(adminErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title="Categories" onClose={onClose}>
      <div className="space-y-5">
        {problem && <FormAlert message={problem} className="" />}
        {!data ? (
          <p role="status" className="text-sm text-[var(--text-secondary)]">
            {error ? 'Could not load the categories.' : 'Loading'}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
            {data.categories.map((c) => (
              <li key={c.id} className="px-4 py-3">
                {editing?.id === c.id ? (
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run(() => renameCategory(c.id, editing.name));
                    }}
                  >
                    <div className="min-w-40 flex-1">
                      <Input
                        label={`New name for ${c.name}`}
                        autoFocus
                        required
                        minLength={2}
                        maxLength={60}
                        value={editing.name}
                        onChange={(e) => setEditing({ id: c.id, name: e.target.value })}
                      />
                    </div>
                    <Button type="submit" variant="primary" size="md" loading={busy}>
                      Save
                    </Button>
                    <Button variant="secondary" size="md" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium break-words text-[var(--text-heading)]">
                        {c.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {plural(c.courseCount, 'course')}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        aria-label={`Rename ${c.name}`}
                        onClick={() => setEditing({ id: c.id, name: c.name })}
                      >
                        Rename
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy || c.courseCount > 0}
                        title={c.courseCount > 0 ? 'Courses still use it' : undefined}
                        aria-label={`Delete ${c.name}`}
                        onClick={() => void run(() => deleteCategory(c.id))}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
            {data.categories.length === 0 && (
              <li className="px-4 py-3 text-sm text-[var(--text-secondary)]">No categories yet.</li>
            )}
          </ul>
        )}
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => createCategory(name)).then((done) => done && setName(''));
          }}
        >
          <div className="min-w-40 flex-1">
            <Input
              label="New category"
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" size="md" disabled={busy}>
            Add
          </Button>
        </form>
        <p className="text-xs text-[var(--text-secondary)]">
          A category can be deleted once no course uses it.
        </p>
      </div>
    </Modal>
  );
}
