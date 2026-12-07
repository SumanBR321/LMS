'use client';

import * as React from 'react';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  helperText?: string;
  error?: string;
  showStrength?: boolean;
}

function getPasswordStrength(value: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barColor: string;
} {
  if (!value) return { score: 0, label: '', barColor: 'bg-[var(--slate-200)]' };

  let points = 0;
  if (value.length >= 10) points += 1;
  if (value.length >= 14) points += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) points += 1;
  if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) points += 1;

  if (points <= 1) return { score: 1, label: 'Weak', barColor: 'bg-[#DC2626]' };
  if (points === 2) return { score: 2, label: 'Fair', barColor: 'bg-[#F2C94C]' };
  if (points === 3) return { score: 3, label: 'Good', barColor: 'bg-[#0973DC]' };
  return { score: 4, label: 'Strong', barColor: 'bg-[#0A7C34]' };
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    { label, helperText, error, required, showStrength = false, id, value, onChange, className = '', ...props },
    ref,
  ) => {
    const [visible, setVisible] = React.useState(false);
    const [internalValue, setInternalValue] = React.useState('');
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const helperId = helperText ? `${inputId}-helper` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    const currentValue = typeof value === 'string' ? value : internalValue;
    const strength = showStrength ? getPasswordStrength(currentValue) : null;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (value === undefined) setInternalValue(e.target.value);
      onChange?.(e);
    };

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-[var(--text-heading)]">
            {label}
            {required && (
              <span className="ml-1 text-[#DC2626]" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}

        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            required={required}
            value={value}
            onChange={handleChange}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={[
              'h-10 w-full rounded-[var(--radius-md)] bg-[var(--bg-surface)] pr-10 pl-3 text-sm text-[var(--text-heading)]',
              'placeholder:text-[var(--text-muted)] border transition-colors duration-120',
              error
                ? 'border-[#DC2626] focus:outline-none focus:ring-3 focus:ring-[#DC2626]/20'
                : 'border-[var(--border-default)] hover:border-[var(--border-strong)] focus:border-[var(--orange-600)] focus:outline-none focus:ring-3 focus:ring-[var(--orange-600)]/20',
              className,
            ].join(' ')}
            {...props}
          />
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            onClick={() => setVisible((prev) => !prev)}
            className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:bg-[var(--slate-100)] hover:text-[var(--text-heading)]"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {showStrength && strength && strength.score > 0 && (
          <div className="mt-0.5 space-y-1">
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={[
                    'h-1.5 rounded-full',
                    step <= strength.score ? strength.barColor : 'bg-[var(--slate-200)]',
                  ].join(' ')}
                />
              ))}
            </div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Password strength: {strength.label}
            </p>
          </div>
        )}

        {error && (
          <p id={errorId} className="flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {helperText && !error && (
          <p id={helperId} className="text-xs text-[var(--text-secondary)]">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

PasswordInput.displayName = 'PasswordInput';
