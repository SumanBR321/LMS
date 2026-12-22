import { ErrorState } from '@/components/ui/Feedback';

/** What a learner page shows until its data arrives. */
export function LoadState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (error) return <ErrorState message="We could not load this page." onRetry={onRetry} />;
  return (
    <div role="status" aria-label="Loading" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="h-48 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)]"
        />
      ))}
    </div>
  );
}
