import * as React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  compact?: boolean;
  interactive?: boolean;
  /** No padding, for content that reaches the card's edges, such as tables and images. */
  flush?: boolean;
}

export function Card({ compact = false, interactive = false, flush = false, className = '', children, ...props }: CardProps) {
  return (
    <div
      className={[
        'rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]',
        flush ? '' : compact ? 'p-5' : 'p-6',
        interactive ? 'transition-shadow duration-120 hover:border-[var(--border-default)] hover:shadow-[var(--shadow-sm)]' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

export interface StatTileProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  caption?: string;
}

export function StatTile({ label, value, icon, caption }: StatTileProps) {
  return (
    <Card compact className="flex items-start gap-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-700)]">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-[var(--text-secondary)]">{label}</p>
        <p className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.01em] tabular-nums text-[var(--text-heading)]">
          {value}
        </p>
        {caption && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{caption}</p>}
      </div>
    </Card>
  );
}
