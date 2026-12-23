'use client';

import { AuthLayout } from '@/components/layout/AuthLayout';
import { RequireSession } from '@/components/auth/RequireSession';
import { TwoFactor } from '@/components/auth/TwoFactor';

/** Where administrators land when the server requires two-step login and they have not set it up. */
export default function TwoFactorPage() {
  return (
    <RequireSession role="admin" allowTwoFactorSetup>
      <AuthLayout>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Protect your account</h2>
        <p className="mt-1.5 mb-6 text-sm text-[var(--text-secondary)]">
          Administrators need two-step login before they can continue.
        </p>
        {/* A full page load, so that every page asks for the account again. */}
        <TwoFactor onDone={() => window.location.replace('/admin')} />
      </AuthLayout>
    </RequireSession>
  );
}
