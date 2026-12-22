'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FormAlert } from '@/components/auth/FormAlert';
import { authErrorMessage, homePathFor, logIn } from '@/lib/auth-api';
import { safeInternalPath } from '@/lib/safe-redirect';

function LoginForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    setSubmitting(true);
    try {
      const user = await logIn(email.trim(), password);
      // A full page load drops redirects the router cached while signed out.
      window.location.replace(
        user.mustChangePassword
          ? '/change-password'
          : (safeInternalPath(searchParams.get('next')) ?? homePathFor(user)),
      );
    } catch (err) {
      setError(authErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Log in to your account</h2>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
        Welcome back. Enter your credentials to continue learning.
      </p>

      {error && <FormAlert message={error} />}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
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
