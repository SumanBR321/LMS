'use client';

import * as React from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { useSession } from '@/components/auth/SessionProvider';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Feedback';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { authErrorMessage, cancelDeletion, requestDeletion } from '@/lib/auth-api';
import { formatDate } from '@/lib/catalog-format';

/** Asks an administrator to delete the account. Nothing is deleted right away. */
export function DeleteAccount() {
  const formId = React.useId();
  const { user, updateUser } = useSession();
  const [open, setOpen] = React.useState(false);
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const requestedAt = user?.deletionRequestedAt;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword('');
    setError(null);
  };
  const ask = () =>
    run(async () => {
      updateUser(await requestDeletion(password));
      setOpen(false);
      setPassword('');
    });
  const takeBack = () =>
    run(async () => {
      await cancelDeletion();
      updateUser({ deletionRequestedAt: null });
    });

  return (
    <>
      <h2 className="text-lg font-semibold text-[#7F1D1D]">Delete Account</h2>
      {requestedAt ? (
        <>
          <p role="status" className="mt-1.5 text-sm leading-6 text-[var(--text-secondary)]">
            You asked for your account to be deleted on {formatDate(requestedAt)}. An administrator
            will review it. You can keep learning until then.
          </p>
          {error && <FormAlert message={error} className="mt-4" />}
          <Button
            variant="secondary"
            size="md"
            className="mt-4"
            loading={busy}
            onClick={() => void takeBack()}
          >
            Keep my account
          </Button>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-sm leading-6 text-[var(--text-secondary)]">
            Ask us to delete your account and personal details. You would lose access to your
            courses. We may have to keep payment records where the law requires it.
          </p>
          <Button variant="destructive" size="md" className="mt-4" onClick={() => setOpen(true)}>
            Request account deletion
          </Button>
        </>
      )}

      <Modal
        open={open}
        title="Request account deletion?"
        onClose={close}
        footer={
          <>
            <Button variant="secondary" size="md" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="destructive" size="md" loading={busy}>
              Send request
            </Button>
          </>
        }
      >
        <form
          id={formId}
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void ask();
          }}
        >
          <p className="text-sm leading-6 text-[var(--text-body)]">
            An administrator will review your request. You can take it back here until your account
            is closed.
          </p>
          {error && <FormAlert message={error} className="" />}
          <PasswordInput
            label="Your password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </form>
      </Modal>
    </>
  );
}
