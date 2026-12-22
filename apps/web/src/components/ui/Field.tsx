import * as React from 'react';

const controlClass =
  'w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-sm text-[var(--text-heading)] placeholder:text-[var(--text-muted)] transition-colors duration-120 hover:border-[var(--border-strong)] focus:border-[var(--orange-600)] focus:outline-none focus:ring-3 focus:ring-[var(--orange-600)]/20';

interface FieldProps {
  label: string;
  helperText?: string;
}

function Field({
  id,
  label,
  helperText,
  children,
}: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[var(--text-heading)]">
        {label}
      </label>
      {children}
      {helperText && (
        <p id={`${id}-helper`} className="text-xs text-[var(--text-secondary)]">
          {helperText}
        </p>
      )}
    </div>
  );
}

export function Textarea({
  label,
  helperText,
  ...props
}: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = React.useId();
  return (
    <Field id={id} label={label} helperText={helperText}>
      <textarea
        id={id}
        aria-describedby={helperText ? `${id}-helper` : undefined}
        className={`${controlClass} p-3 leading-6`}
        {...props}
      />
    </Field>
  );
}

export function Select({
  label,
  helperText,
  children,
  ...props
}: FieldProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = React.useId();
  return (
    <Field id={id} label={label} helperText={helperText}>
      <select
        id={id}
        aria-describedby={helperText ? `${id}-helper` : undefined}
        className={`${controlClass} h-10 px-3`}
        {...props}
      >
        {children}
      </select>
    </Field>
  );
}

export function Checkbox({
  label,
  helperText,
  ...props
}: FieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-[var(--text-body)]">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[var(--orange-600)]"
        {...props}
      />
      <span>
        {label}
        {helperText && (
          <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">{helperText}</span>
        )}
      </span>
    </label>
  );
}
