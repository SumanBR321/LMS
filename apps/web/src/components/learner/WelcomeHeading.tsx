'use client';

import { useSession } from '@/components/auth/SessionProvider';

export function WelcomeHeading() {
  const { user } = useSession();
  const firstName = user?.fullName.split(' ')[0];
  return (
    <h2 className="text-[28px] leading-9 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
      {firstName ? `Welcome back, ${firstName}` : 'Welcome back'}
    </h2>
  );
}
