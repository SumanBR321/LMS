'use client';

import * as React from 'react';
import { useApi } from '@/lib/use-api';

type ListResponse = { total: number; page: number; pageSize: number } & Record<string, unknown>;

/** One searchable, filterable, paged admin list. `key` is where the API puts the rows. */
export function useList<T>(path: string, key: string, initialFilters: Record<string, string> = {}) {
  const [query, setQueryNow] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [filters, setFilters] = React.useState(initialFilters);
  const [page, setPage] = React.useState(1);
  const timer = React.useRef<number | undefined>(undefined);

  // Searches once typing pauses, not on every key.
  const setQuery = (text: string) => {
    setQueryNow(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setSearch(text.trim());
      setPage(1);
    }, 300);
  };
  const setFilter = (name: string, value: string) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  };

  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set('q', search);
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value);

  const { data, error, reload } = useApi<ListResponse>(`${path}?${params}`);
  return {
    /** The whole answer, for lists that come with more than rows. */
    data,
    rows: data ? (data[key] as T[]) : undefined,
    pageCount: data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1,
    error,
    reload,
    query,
    setQuery,
    filters,
    setFilter,
    page,
    setPage,
    narrowed: search !== '' || Object.values(filters).some(Boolean),
  };
}

export type List<T> = ReturnType<typeof useList<T>>;
