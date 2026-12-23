'use client';

import * as React from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Feedback';
import { Textarea } from '@/components/ui/Field';
import { adminErrorMessage } from '@/lib/admin-api';

/** Confirms a change to someone's access. The reason is kept in the audit log. */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  destructive = false,
  ready = true,
  children,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  /** False while something else in the dialog still has to be filled in. */
  ready?: boolean;
  children?: React.ReactNode;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const formId = React.useId();
  const [reason, setReason] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onConfirm(reason);
    } catch (err) {
      setError(adminErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={title}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant={destructive ? 'destructive' : 'primary'}
            size="md"
            loading={saving}
            disabled={!ready || reason.trim().length < 3}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} className="space-y-4">
        <p className="text-sm leading-6 text-[var(--text-body)]">{description}</p>
        {error && <FormAlert message={error} className="" />}
        {children}
        <Textarea
          label="Reason"
          required
          rows={2}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          helperText="Only administrators see this. It is kept in the audit log."
        />
      </form>
    </Modal>
  );
}
