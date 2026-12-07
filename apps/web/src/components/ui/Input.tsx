import * as React from 'react';
import { AlertCircle } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, helperText, error, required, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const helperId = helperText ? `${inputId}-helper` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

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
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={[
            'h-10 w-full rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]',
            'placeholder:text-[var(--text-muted)] border transition-colors duration-120',
            error
              ? 'border-[#DC2626] focus:outline-none focus:ring-3 focus:ring-[#DC2626]/20'
              : 'border-[var(--border-default)] hover:border-[var(--border-strong)] focus:border-[var(--orange-600)] focus:outline-none focus:ring-3 focus:ring-[var(--orange-600)]/20',
            'disabled:bg-[var(--bg-subtle)] disabled:text-[var(--slate-500)] disabled:cursor-not-allowed',
            className,
          ].join(' ')}
          {...props}
        />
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

Input.displayName = 'Input';
