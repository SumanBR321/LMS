'use client';

import * as React from 'react';
import QRCode from 'qrcode';
import { FormAlert } from '@/components/auth/FormAlert';
import { useSession } from '@/components/auth/SessionProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { authErrorMessage, disableTwoFactor, enableTwoFactor, startTwoFactor } from '@/lib/auth-api';

/** Drawn here, so the secret key never goes to another website. */
function QrImage({ text }: { text: string }) {
  const { size, data } = React.useMemo(() => QRCode.create(text).modules, [text]);
  const path = Array.from(data, (on, i) =>
    on ? `M${(i % size) + 4} ${Math.floor(i / size) + 4}h1v1h-1z` : '',
  ).join('');
  return (
    <svg
      viewBox={`0 0 ${size + 8} ${size + 8}`}
      role="img"
      aria-label="QR code for your authenticator app"
      shapeRendering="crispEdges"
      className="h-48 w-48 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--white)]"
    >
      <path d={path} fill="#0B1220" />
    </svg>
  );
}

type Step =
  | { name: 'idle' }
  | { name: 'scan'; secret: string; url: string }
  | { name: 'codes'; codes: string[] };

/** Turns two-step login on or off for the administrator who is logged in. */
export function TwoFactor({ onDone }: { onDone?: () => void }) {
  const { user, updateUser } = useSession();
  const [step, setStep] = React.useState<Step>({ name: 'idle' });
  const [password, setPassword] = React.useState('');
  const [code, setCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const on = user?.twoFactorEnabled ?? false;

  const run = (action: () => Promise<void>) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await action();
      setCode('');
      setPassword('');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const start = run(async () => setStep({ name: 'scan', ...(await startTwoFactor(password)) }));
  const enable = run(async () => {
    setStep({ name: 'codes', codes: await enableTwoFactor(code) });
    updateUser({ twoFactorEnabled: true });
  });
  const disable = run(async () => {
    await disableTwoFactor(password, code);
    updateUser({ twoFactorEnabled: false });
  });

  const passwordField = (
    <PasswordInput
      label="Your password"
      name="twoFactorPassword"
      autoComplete="current-password"
      required
      value={password}
      onChange={(e) => setPassword(e.target.value)}
    />
  );
  const codeField = (helperText: string) => (
    <Input
      label="Login code"
      name="twoFactorCode"
      autoComplete="one-time-code"
      required
      maxLength={20}
      value={code}
      onChange={(e) => setCode(e.target.value)}
      helperText={helperText}
    />
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-lg font-semibold text-[var(--text-heading)]">Two-step login</h3>
        <Badge variant={on ? 'success' : 'warning'}>{on ? 'On' : 'Off'}</Badge>
      </div>

      {step.name === 'codes' ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm leading-6 text-[var(--text-body)]">
            Two-step login is on. Keep these recovery codes somewhere safe, not on your phone. Each
            one works once if you lose your phone. You will not see them again.
          </p>
          <ul className="grid grid-cols-2 gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 font-mono text-sm text-[var(--text-heading)]">
            {step.codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setStep({ name: 'idle' });
              onDone?.();
            }}
          >
            I have saved them
          </Button>
        </div>
      ) : step.name === 'scan' ? (
        <form onSubmit={enable} className="mt-4 space-y-4">
          <p className="text-sm leading-6 text-[var(--text-body)]">
            Scan this with an authenticator app, such as Google Authenticator or Microsoft
            Authenticator. Then enter the 6-digit code it shows.
          </p>
          <QrImage text={step.url} />
          <p className="text-xs text-[var(--text-secondary)]">
            Cannot scan it? Enter this key in the app:
            <span data-testid="setup-key" className="mt-1 block font-mono break-all text-[var(--text-heading)]">
              {step.secret}
            </span>
          </p>
          {error && <FormAlert message={error} className="" />}
          {codeField('Codes change every 30 seconds.')}
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="md"
              disabled={busy}
              onClick={() => {
                setError(null);
                setStep({ name: 'idle' });
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={busy}>
              Turn on
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={on ? disable : start} className="mt-3 space-y-4">
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            {on
              ? 'Logging in needs a code from your authenticator app. To move to a new phone, turn it off and on again.'
              : 'Protects your account even if someone learns your password. You need an authenticator app on your phone.'}
          </p>
          {error && <FormAlert message={error} className="" />}
          {passwordField}
          {on && codeField('From your authenticator app, or a recovery code.')}
          <Button type="submit" variant={on ? 'secondary' : 'primary'} size="md" loading={busy}>
            {on ? 'Turn off' : 'Set up two-step login'}
          </Button>
        </form>
      )}
    </>
  );
}
