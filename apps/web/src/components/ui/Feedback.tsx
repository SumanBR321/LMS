'use client';

import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
      <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[var(--slate-100)] text-[var(--slate-400)]">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-[var(--text-heading)]">{title}</h3>
      <p className="mt-1.5 max-w-[40ch] text-sm text-[var(--text-secondary)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message = 'Something went wrong while loading this content.',
  requestId,
  onRetry,
}: {
  message?: string;
  requestId?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[#FECACA] bg-[#FFF1F2] px-6 py-10 text-center"
    >
      <AlertCircle className="h-8 w-8 text-[#DC2626]" aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-[#7F1D1D]">{message}</p>
      {requestId && (
        <p className="mt-1 font-mono text-xs text-[#7F1D1D]/80">Request ID: {requestId}</p>
      )}
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-[var(--overlay)]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-[560px] rounded-[var(--radius-xl)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <h3 className="text-lg font-semibold text-[var(--text-heading)]">{title}</h3>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--slate-100)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            size="md"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-6 text-[var(--text-body)]">{description}</p>
    </Modal>
  );
}

export function Toast({
  variant = 'info',
  title,
  description,
  onDismiss,
}: {
  variant?: 'success' | 'error' | 'info';
  title: string;
  description?: string;
  onDismiss: () => void;
}) {
  const barColor =
    variant === 'success'
      ? 'bg-[#0A7C34]'
      : variant === 'error'
        ? 'bg-[#DC2626]'
        : 'bg-[#0973DC]';

  const icon =
    variant === 'success' ? (
      <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0A7C34]" aria-hidden="true" />
    ) : variant === 'error' ? (
      <AlertCircle className="h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
    ) : (
      <Info className="h-5 w-5 shrink-0 text-[#0973DC]" aria-hidden="true" />
    );

  return (
    <div
      role="status"
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className="relative flex w-full max-w-[360px] overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]"
    >
      <div className={`w-1 shrink-0 ${barColor}`} />
      <div className="flex flex-1 items-start gap-3 p-3.5">
        {icon}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--text-heading)]">{title}</p>
          {description && (
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={onDismiss}
          className="text-[var(--text-muted)] hover:text-[var(--text-heading)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
