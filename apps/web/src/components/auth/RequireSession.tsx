'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/components/auth/SessionProvider';
import { ErrorState } from '@/components/ui/Feedback';

/** Shows its children only to a signed-in user. The API still checks every request for data. */
export function RequireSession({
  role,
  allowPasswordChange = false,
  allowTwoFactorSetup = false,
  children,
}: {
  role?: 'admin';
  allowPasswordChange?: boolean;
  allowTwoFactorSetup?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { status, user, reload } = useSession();

  let redirectTo: string | null = null;
  if (status === 'guest') redirectTo = '/login';
  else if (user?.mustChangePassword && !allowPasswordChange) redirectTo = '/change-password';
  else if (user && role && user.role !== role) redirectTo = '/forbidden';
  else if (user?.twoFactorSetupRequired && role && !allowTwoFactorSetup) redirectTo = '/two-factor';

  React.useEffect(() => {
    if (!redirectTo) return;
    const { pathname, search } = window.location;
    // Changing the password signs the user out, so don't send them back to that page after login.
    const returnHere = redirectTo === '/login' && !allowPasswordChange;
    router.replace(
      returnHere ? `/login?next=${encodeURIComponent(pathname + search)}` : redirectTo,
    );
  }, [redirectTo, allowPasswordChange, router]);

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-[480px] px-4 py-20">
        <ErrorState message="We could not reach the server." onRetry={() => void reload()} />
      </div>
    );
  }
  if (status !== 'authenticated' || redirectTo) {
    return (
      <div role="status" className="flex min-h-screen items-center justify-center">
        <span className="text-sm text-[var(--text-secondary)]">Loading your account</span>
      </div>
    );
  }
  return children;
}
