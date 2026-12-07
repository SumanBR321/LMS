'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, MailCheck } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';

export default function RegisterPage() {
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [registered, setRegistered] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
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
    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setRegistered(true);
    setCooldown(60);
  };

  if (registered) {
    return (
      <AuthLayout>
        <div className="space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DBEAFE] text-[#0973DC]">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Check your email</h2>
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            We&apos;ve sent a verification link to{' '}
            <span className="font-medium text-[var(--text-heading)]">{email}</span>. Verify your email before purchasing courses.
          </p>

          <div className="flex flex-col gap-3 pt-2">
            <Button
              variant="secondary"
              size="md"
              disabled={cooldown > 0}
              onClick={() => setCooldown(60)}
            >
              {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend verification email'}
            </Button>
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setRegistered(false);
                setError(null);
              }}
            >
              Change email address
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Create your account</h2>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Register to enroll in courses, track progress, and earn certificates.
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

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            label="Full name"
            name="fullName"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Jeethendra Reddy"
          />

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

          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-mobile" className="text-sm font-medium text-[var(--text-heading)]">
              Mobile number <span className="text-[#DC2626]" aria-hidden="true">*</span>
            </label>
            <div className="flex">
              <span className="inline-flex h-10 items-center rounded-l-[var(--radius-md)] border border-r-0 border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 text-sm font-medium text-[var(--text-secondary)]">
                +91
              </span>
              <input
                id="register-mobile"
                name="mobile"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                className="h-10 w-full rounded-r-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--text-heading)] placeholder:text-[var(--text-muted)] focus:border-[var(--orange-600)] focus:outline-none"
              />
            </div>
          </div>

          <PasswordInput
            label="Password"
            name="password"
            autoComplete="new-password"
            required
            showStrength
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 10 characters"
            helperText="Minimum 10 characters"
          />

          <PasswordInput
            label="Confirm password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
          />

          <label className="flex items-start gap-2.5 text-xs leading-5 text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)]"
            />
            <span>
              I agree to the{' '}
              <Link href="/terms" className="text-[var(--text-link)] hover:underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="text-[var(--text-link)] hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          <Button type="submit" variant="primary" size="lg" className="w-full">
            Create account
          </Button>
        </form>

        <div className="mt-6 border-t border-[var(--border-subtle)] pt-5 text-center text-sm text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-semibold text-[var(--text-link)] hover:text-[var(--text-link-hover)] hover:underline"
          >
            Log in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
