import * as React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'ghost' | 'destructive' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leadingIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--action-bg)] text-[var(--action-text)] hover:bg-[var(--action-bg-hover)] active:bg-[var(--action-bg-active)]',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--text-heading)] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]',
  dark: 'bg-[var(--navy-900)] text-[var(--white)] hover:bg-[var(--navy-800)]',
  ghost: 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--slate-100)]',
  destructive: 'bg-[#DC2626] text-[var(--white)] hover:bg-[#B91C1C]',
  link: 'bg-transparent text-[var(--text-link)] hover:text-[var(--text-link-hover)] hover:underline px-0',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-4 text-[13px] font-medium rounded-[var(--radius-md)]',
  md: 'h-10 px-5 text-sm font-semibold rounded-[var(--radius-md)]',
  lg: 'h-12 px-6 text-base font-semibold rounded-[var(--radius-md)]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leadingIcon,
      children,
      className = '',
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={[
          'inline-flex items-center justify-center gap-2 transition-colors duration-120',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
          'disabled:bg-[var(--slate-200)] disabled:text-[var(--slate-500)] disabled:border-transparent disabled:cursor-not-allowed',
          variantClasses[variant],
          variant === 'link' ? 'h-auto py-1' : sizeClasses[size],
          className,
        ].join(' ')}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : leadingIcon}
        <span>{children}</span>
      </button>
    );
  },
);

Button.displayName = 'Button';
