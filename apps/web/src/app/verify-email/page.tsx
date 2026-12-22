'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/Button';
import { FormAlert } from '@/components/auth/FormAlert';
import { ResendVerification } from '@/components/auth/ResendVerification';
import { authErrorMessage, isInvalidLink, verifyEmail } from '@/lib/auth-api';

type Status = 'verifying' | 'verified' | 'invalid' | 'failed';

function VerifyEmailStatus() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = React.useState<Status>(token ? 'verifying' : 'invalid');
  const [error, setError] = React.useState('');
  // The link works once, so the request must not repeat when React re-runs the effect.
  const requested = React.useRef(false);

  const verify = React.useCallback(async () => {
    if (!token) return;
    setStatus('verifying');
    try {
      await verifyEmail(token);
      setStatus('verified');
    } catch (err) {
      setError(authErrorMessage(err));
      setStatus(isInvalidLink(err) ? 'invalid' : 'failed');
    }
  }, [token]);

  React.useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    void verify();
  }, [verify]);

  if (status === 'verifying') {
    return (
      <div role="status" className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        Verifying your email address
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="space-y-4">
        <FormAlert message={error} className="" />
        <Button variant="primary" size="lg" className="w-full" onClick={() => void verify()}>
          Try again
        </Button>
      </div>
    );
  }

  if (status === 'invalid') {
    return (
      <div className="space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF9C3] text-[#854D0E]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
          Verification link expired
        </h2>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">
          This link is invalid, expired or already used. If you have not verified yet, request a new one below.
        </p>
        <div className="flex flex-col gap-3 pt-2">
          <ResendVerification />
          <Link href="/login">
            <Button variant="secondary" size="md" className="w-full">
              Back to log in
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0A7C34]">
        <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Email verified</h2>
      <p className="text-sm leading-6 text-[var(--text-secondary)]">
        Your email address is verified. Log in to enroll in courses.
      </p>
      <div className="pt-2">
        <Link href="/login">
          <Button variant="primary" size="lg" className="w-full">
            Log in
          </Button>
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="h-48 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <VerifyEmailStatus />
      </Suspense>
    </AuthLayout>
  );
}
