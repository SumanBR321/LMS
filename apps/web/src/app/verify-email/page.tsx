'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/Button';

function VerifyEmailStatus() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (!token) {
    return (
      <div className="space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF9C3] text-[#854D0E]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
          Verification link expired
        </h2>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">
          This email verification link is invalid or has expired. Request a new verification email below.
        </p>
        <div className="flex flex-col gap-3 pt-2">
          <Button
            variant="primary"
            size="lg"
            disabled={cooldown > 0}
            onClick={() => setCooldown(60)}
            className="w-full"
          >
            {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend verification link'}
          </Button>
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
        Your email address is verified. You can now enroll in courses and access your learning dashboard.
      </p>
      <div className="pt-2">
        <Link href="/dashboard">
          <Button variant="primary" size="lg" className="w-full">
            Continue to dashboard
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
