import * as React from 'react';

export type BadgeVariant = 'neutral' | 'success' | 'danger' | 'warning' | 'info' | 'brand';

const variantStyles: Record<BadgeVariant, string> = {
  neutral: 'bg-[#F1F5F9] border-[#E2E8F0] text-[#455972]',
  success: 'bg-[#ECFDF5] border-[#BBF7D0] text-[#003D1B]',
  danger: 'bg-[#FFF1F2] border-[#FECACA] text-[#7F1D1D]',
  warning: 'bg-[#FEF9C3] border-[#FDE68A] text-[#854D0E]',
  info: 'bg-[#DBEAFE] border-[#BFDBFE] text-[#0C4A8F]',
  brand: 'bg-[#FFEDD5] border-[#FED7AA] text-[#9A3412]',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  icon?: React.ReactNode;
}

export function Badge({ variant = 'neutral', icon, children, className = '', ...props }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex h-6 items-center gap-1 rounded-[6px] border px-2 text-xs font-semibold',
        variantStyles[variant],
        className,
      ].join(' ')}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
