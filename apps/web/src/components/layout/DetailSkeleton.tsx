/** Shown while a course or bundle page loads. */
export function DetailSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <div className="h-72 bg-[var(--navy-900)]" />
      <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-10 md:px-6">
        <div className="h-40 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)] lg:w-2/3" />
        <div className="h-64 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)] lg:w-2/3" />
      </div>
    </div>
  );
}
