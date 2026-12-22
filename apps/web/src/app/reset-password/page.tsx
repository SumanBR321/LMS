'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FormAlert } from '@/components/auth/FormAlert';
import { authErrorMessage, isInvalidLink, resetPassword } from '@/lib/auth-api';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [linkInvalid, setLinkInvalid] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  if (!token || linkInvalid) {
    return (
      <div className="space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1F2] text-[#DC2626]">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Invalid or expired link</h2>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">
          This password reset link is missing, expired or already used. Please request a new one.
        </p>
        <div className="pt-2">
          <Link href="/forgot-password">
            <Button variant="primary" size="lg" className="w-full">
              Request a new link
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0A7C34]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Password updated</h2>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">
          Your password has been updated and all previous sessions have been signed out.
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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10) {
      setError('Password must be at least 10 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      if (isInvalidLink(err)) setLinkInvalid(true);
      else setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Set a new password</h2>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
        Choose a strong password of at least 10 characters.
      </p>

      {error && <FormAlert message={error} />}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <PasswordInput
          label="New password"
          name="password"
          autoComplete="new-password"
          required
          showStrength
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 10 characters"
        />
        <PasswordInput
          label="Confirm new password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter your password"
        />
        <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
          Update password
        </Button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="h-56 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
