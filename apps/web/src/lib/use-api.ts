'use client';

import * as React from 'react';
import { apiClient } from '@/lib/api-client';

interface ApiState<T> {
  path: string;
  data?: T;
  error?: unknown;
}

/** Loads one API address for a signed-in page, and again whenever the page is shown again. */
export function useApi<T>(path: string) {
  const [state, setState] = React.useState<ApiState<T>>({ path });

  const load = React.useCallback(
    (isCurrent: () => boolean = () => true) =>
      apiClient<T>(path).then(
        (data) => isCurrent() && setState({ path, data }),
        (error: unknown) => isCurrent() && setState({ path, error }),
      ),
    [path],
  );

  React.useEffect(() => {
    let current = true;
    void load(() => current);
    return () => {
      current = false;
    };
  }, [load]);

  const mutate = React.useCallback((change: (data: T) => T) => {
    setState((prev) => (prev.data ? { ...prev, data: change(prev.data) } : prev));
  }, []);

  // A result for a previous address must not appear under the new one.
  const { data, error } = state.path === path ? state : { data: undefined, error: undefined };
  const reload = React.useCallback(() => void load(), [load]);
  return { data, error, reload, mutate };
}
