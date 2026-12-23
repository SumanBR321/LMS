import * as React from 'react';

export interface ProgressBarProps {
  value: number;
  compact?: boolean;
  showLabel?: boolean;
  label?: string;
}

export function ProgressBar({
  value,
  compact = false,
  showLabel = true,
  label,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const isComplete = clamped === 100;

  return (
    <div className="space-y-1.5">
      {(label || showLabel) && (
        <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
          <span className="text-[var(--text-secondary)]">{label ?? 'Progress'}</span>
          {showLabel && (
            <span className={isComplete ? 'text-[#0A7C34]' : 'text-[var(--text-heading)]'}>
              {clamped}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label ?? 'Progress'}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className={[
          'w-full overflow-hidden rounded-full bg-[var(--slate-200)]',
          compact ? 'h-1.5' : 'h-2',
        ].join(' ')}
      >
        <div
          className={[
            'h-full rounded-full transition-all duration-200',
            isComplete ? 'bg-[#0A7C34]' : 'bg-[var(--orange-600)]',
          ].join(' ')}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
