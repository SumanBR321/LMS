'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';

/** Allow internal relative paths only (prevents open-redirect vulnerabilities). */
function getSafeRedirect(nextParam: string | null): string {
  if (!nextParam) return '/dashboard';
  if (nextParam.startsWith('/') && !nextParam.startsWith('//') && !nextParam.includes('\\')) {
    return nextParam;
  }
  return '/dashboard';
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError('Please enter your email or mobile number and password.');
      return;
    }

    setSubmitting(true);
    // Mock navigation until backend auth API is wired in Phase 1 Backend (§5.1)
    const target = getSafeRedirect(searchParams.get('next'));
    router.push(target);
  };

  return (
    <div>
      <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Log in to your account</h2>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
        Welcome back. Enter your credentials to continue learning.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[#FECACA] bg-[#FFF1F2] p-3 text-sm text-[#7F1D1D]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <Input
          label="Email or mobile number"
          name="identifier"
          autoComplete="username"
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="you@example.com"
        />

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-sm font-medium text-[var(--text-heading)]">
              Password <span className="text-[#DC2626]" aria-hidden="true">*</span>
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[var(--text-link)] hover:text-[var(--text-link-hover)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />
        </div>

        <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
          Log in
        </Button>
      </form>

      <div className="mt-6 border-t border-[var(--border-subtle)] pt-5 text-center text-sm text-[var(--text-secondary)]">
        New to JASKRON?{' '}
        <Link
          href="/register"
          className="font-semibold text-[var(--text-link)] hover:text-[var(--text-link-hover)] hover:underline"
        >
          Create an account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
