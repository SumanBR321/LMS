'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { useList } from '@/lib/use-list';

/** Finds one item in an admin list by typing, and hands it over when chosen. */
export function SearchPicker<T extends { id: string }>({
  label,
  helperText,
  path,
  listKey,
  status = '',
  name,
  detail,
  exclude = [],
  onPick,
}: {
  label: string;
  helperText?: string;
  path: string;
  listKey: string;
  status?: string;
  name: (item: T) => string;
  detail: (item: T) => string;
  exclude?: string[];
  onPick: (item: T) => void;
}) {
  const list = useList<T>(path, listKey, { status });
  const found = list.rows?.filter((item) => !exclude.includes(item.id)).slice(0, 6);
  return (
    <div className="space-y-2">
      <Input
        label={label}
        type="search"
        autoComplete="off"
        maxLength={100}
        placeholder="Type to search"
        value={list.query}
        onChange={(e) => list.setQuery(e.target.value)}
        // Pickers sit inside forms, which Enter would otherwise send.
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        helperText={helperText}
      />
      <ul className="max-h-60 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
        {!found || found.length === 0 ? (
          <li className="px-3 py-2.5 text-sm text-[var(--text-secondary)]" role="status">
            {found ? 'Nothing found' : list.error ? 'Could not load the list' : 'Searching'}
          </li>
        ) : (
          found.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  list.setQuery('');
                  onPick(item);
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span className="min-w-0 truncate font-medium text-[var(--text-heading)]">
                  {name(item)}
                </span>
                <span className="min-w-0 shrink-0 truncate text-xs text-[var(--text-secondary)]">
                  {detail(item)}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

/** Something already chosen, with a way to take it out again. */
export function Picked({
  children,
  removeLabel,
  onRemove,
}: {
  children: React.ReactNode;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-heading)]">
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        aria-label={removeLabel}
        title={removeLabel}
        onClick={onRemove}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--slate-200)] hover:text-[var(--text-heading)]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
