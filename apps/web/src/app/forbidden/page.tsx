import Link from 'next/link';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/Button';

export default function ForbiddenPage() {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-canvas)] py-20">
        <div className="mx-auto max-w-[480px] px-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            403 · Forbidden
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--text-heading)]">
            Access denied
          </h1>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            You do not have permission to view this page.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/dashboard">
              <Button variant="primary" size="md">
                Go to dashboard
              </Button>
            </Link>
            <Link href="/contact">
              <Button variant="secondary" size="md">
                Contact support
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
