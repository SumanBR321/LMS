'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import type { List } from '@/lib/use-list';

export interface Column<T> {
  header: string;
  cell: (row: T) => React.ReactNode;
  /** For amounts, counts and buttons. */
  right?: boolean;
  /** For dates. */
  nowrap?: boolean;
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  dense = false,
}: {
  columns: Column<T>[];
  rows: T[];
  /** Less space between columns, for tables with many numbers. */
  dense?: boolean;
}) {
  const padding = dense ? 'px-3 first:pl-5 last:pr-5' : 'px-5';
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
            {columns.map((c) => (
              <th key={c.header} scope="col" className={`${padding} py-3 whitespace-nowrap ${c.right ? 'text-right' : ''}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-[var(--bg-subtle)]">
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={`${padding} py-3.5 text-[var(--text-secondary)] ${c.right ? 'text-right tabular-nums' : ''} ${c.nowrap ? 'whitespace-nowrap' : ''}`}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Filter {
  name: string;
  label: string;
  /** Value and text. The first one is usually "All". */
  options: [value: string, text: string][];
}

/** Previous and next, when a list has more than one page. */
export function Pages<T>({ list: { rows, page, setPage, pageCount } }: { list: List<T> }) {
  if (!rows || (pageCount <= 1 && page <= 1)) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 text-sm">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      <span className="tabular-nums text-[var(--text-secondary)]">
        Page {page} of {Math.max(page, pageCount)}
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= pageCount}
        onClick={() => setPage(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}

/** Search, filters, table and pages for one admin list. */
export function ListView<T extends { id: string }>({
  list,
  columns,
  search,
  filters = [],
  empty,
}: {
  list: List<T>;
  columns: Column<T>[];
  search?: string;
  filters?: Filter[];
  empty: { icon: React.ReactNode; title: string; description: string };
}) {
  const { rows } = list;
  return (
    <>
      {(search || filters.length > 0) && (
        <Card compact className="flex flex-wrap items-center gap-3">
          {search && (
            <div className="relative w-full max-w-xs sm:mr-auto">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={list.query}
                maxLength={100}
                onChange={(e) => list.setQuery(e.target.value)}
                placeholder={search}
                aria-label={search}
                className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-3 pl-9 text-sm text-[var(--text-heading)] focus:border-[var(--orange-600)] focus:outline-none"
              />
            </div>
          )}
          {filters.map((f) => (
            <select
              key={f.name}
              value={list.filters[f.name] ?? ''}
              onChange={(e) => list.setFilter(f.name, e.target.value)}
              aria-label={f.label}
              className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
            >
              {f.options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          ))}
        </Card>
      )}

      {!rows ? (
        <LoadState error={list.error} onRetry={list.reload} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={empty.icon}
          title={list.narrowed ? 'Nothing matches' : empty.title}
          description={list.narrowed ? 'Try a different search or filter.' : empty.description}
        />
      ) : (
        <Card flush className="overflow-hidden">
          <DataTable columns={columns} rows={rows} />
        </Card>
      )}

      <Pages list={list} />
    </>
  );
}
