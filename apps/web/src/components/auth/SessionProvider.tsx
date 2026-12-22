'use client';

import * as React from 'react';
import { ApiError, hasSessionCookie } from '@/lib/api-client';
import { fetchCurrentUser, logOut, type SessionUser } from '@/lib/auth-api';

type SessionState =
  | { status: 'loading' | 'guest' | 'error'; user: null }
  | { status: 'authenticated'; user: SessionUser };

type SessionContextValue = SessionState & {
  reload: () => Promise<void>;
  updateUser: (changes: Partial<SessionUser>) => void;
  signOut: () => Promise<void>;
};

const SessionContext = React.createContext<SessionContextValue | null>(null);

const GUEST: SessionState = { status: 'guest', user: null };

async function loadSession(): Promise<SessionState> {
  if (!hasSessionCookie()) return GUEST;
  try {
    return { status: 'authenticated', user: await fetchCurrentUser() };
  } catch (err) {
    // 401: session ended. 403: account suspended. Anything else is a fault, not a signed-out user.
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return GUEST;
    return { status: 'error', user: null };
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<SessionState>({ status: 'loading', user: null });

  const reload = React.useCallback(async () => {
    setState(await loadSession());
  }, []);

  React.useEffect(() => {
    let active = true;
    void loadSession().then((next) => {
      if (active) setState(next);
    });
    // Signing out in another tab removes the cookie; notice when this tab is used again.
    const onFocus = () => {
      if (!hasSessionCookie()) setState(GUEST);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const updateUser = React.useCallback((changes: Partial<SessionUser>) => {
    setState((prev) =>
      prev.status === 'authenticated' ? { ...prev, user: { ...prev.user, ...changes } } : prev,
    );
  }, []);

  const signOut = React.useCallback(async () => {
    await logOut();
    // A full page load clears anything the previous user had loaded.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
  }, []);

  const value = React.useMemo(
    () => ({ ...state, reload, updateUser, signOut }),
    [state, reload, updateUser, signOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = React.useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
