'use client';

import * as React from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/Feedback';
import { FormAlert } from '@/components/auth/FormAlert';
import {
  authErrorMessage,
  fetchSessions,
  revokeOtherSessions,
  revokeSession,
  type DeviceSession,
} from '@/lib/auth-api';

function deviceName(userAgent: string | null): string {
  const ua = userAgent ?? '';
  // Order matters: Edge and Opera also say Chrome, Chrome also says Safari, Android also says Linux.
  const browser = [
    ['Edg', 'Edge'],
    ['OPR', 'Opera'],
    ['Firefox', 'Firefox'],
    ['Chrome', 'Chrome'],
    ['Safari', 'Safari'],
  ].find(([key]) => ua.includes(key))?.[1];
  const system = [
    ['iPhone', 'iPhone'],
    ['iPad', 'iPad'],
    ['Android', 'Android'],
    ['Windows', 'Windows'],
    ['Mac OS', 'macOS'],
    ['Linux', 'Linux'],
  ].find(([key]) => ua.includes(key))?.[1];
  return [browser, system].filter(Boolean).join(' on ') || 'Unknown device';
}

export function ActiveSessions() {
  const [sessions, setSessions] = React.useState<DeviceSession[] | null>(null);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      setSessions(await fetchSessions());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetchSessions().then(
      (list) => active && setSessions(list),
      () => active && setLoadFailed(true),
    );
    return () => {
      active = false;
    };
  }, []);

  const run = async (key: string, action: () => Promise<void>) => {
    setError(null);
    setBusy(key);
    try {
      await action();
      await load();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[var(--text-heading)]">Active Sessions</h2>
        <Button
          variant="secondary"
          size="sm"
          loading={busy === 'others'}
          disabled={busy !== null || !sessions?.some((s) => !s.current)}
          onClick={() => void run('others', revokeOtherSessions)}
        >
          Log out other devices
        </Button>
      </div>
      <p className="mt-1.5 text-xs text-[var(--text-muted)]">
        A device you log out can stay signed in for up to 15 minutes.
      </p>
      {error && <FormAlert message={error} className="mt-4" />}
      {loadFailed && (
        <div className="mt-4">
          <ErrorState message="We could not load your sessions." onRetry={() => void load()} />
        </div>
      )}
      {!sessions && !loadFailed && (
        <div className="mt-4 h-14 animate-pulse rounded bg-[var(--slate-200)]" />
      )}
      <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
        {sessions?.map((s) => {
          const Icon = /Mobi|Android/.test(s.userAgent ?? '') ? Smartphone : Monitor;
          return (
            <li key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                <Icon className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                <div>
                  <p className="font-medium text-[var(--text-heading)]">{deviceName(s.userAgent)}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Last active {formatIstDateTime(s.lastActiveAt)}
                  </p>
                </div>
              </div>
              {s.current ? (
                <Badge variant="success">This device</Badge>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={busy === s.id}
                  disabled={busy !== null}
                  onClick={() => void run(s.id, () => revokeSession(s.id))}
                >
                  Log out
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
