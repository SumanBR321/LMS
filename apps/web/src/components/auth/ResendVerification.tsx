'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FormAlert } from '@/components/auth/FormAlert';
import { authErrorMessage, resendVerification } from '@/lib/auth-api';

const COOLDOWN_SECONDS = 60;

/** Asks for the address when it is not already known, for example on an expired link. */
export function ResendVerification({
  email: knownEmail,
  initialCooldown = 0,
}: {
  email?: string;
  initialCooldown?: number;
}) {
  const [email, setEmail] = React.useState(knownEmail ?? '');
  const [cooldown, setCooldown] = React.useState(initialCooldown);
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      await resendVerification(email.trim());
      setSent(true);
      setCooldown(COOLDOWN_SECONDS);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && <FormAlert message={error} className="" />}
      {sent && (
        <p role="status" className="text-sm leading-6 text-[var(--text-secondary)]">
          If this address still needs verifying, a new link is on its way.
        </p>
      )}
      {!knownEmail && (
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
      )}
      <Button
        type="submit"
        variant={knownEmail ? 'secondary' : 'primary'}
        size={knownEmail ? 'md' : 'lg'}
        loading={sending}
        disabled={cooldown > 0}
        className="w-full"
      >
        {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend verification email'}
      </Button>
    </form>
  );
}
