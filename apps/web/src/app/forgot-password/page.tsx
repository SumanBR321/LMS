'use client';

import * as React from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FormAlert } from '@/components/auth/FormAlert';
import { authErrorMessage, requestPasswordReset } from '@/lib/auth-api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      {sent ? (
        <div className="space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DBEAFE] text-[#0973DC]">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Check your inbox</h2>
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            If an account exists for that email address, we&apos;ve sent a password reset link. Links expire after 30 minutes.
          </p>
          <div className="pt-2">
            <Link href="/login">
              <Button variant="secondary" size="md" className="w-full">
                Back to log in
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Forgot password?</h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Enter your account email and we&apos;ll send you a reset link.
          </p>

          {error && <FormAlert message={error} />}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <Input
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
              Send reset link
            </Button>
          </form>

          <div className="mt-6 text-center text-sm">
            <Link
              href="/login"
              className="font-medium text-[var(--text-link)] hover:text-[var(--text-link-hover)] hover:underline"
            >
              Back to log in
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
