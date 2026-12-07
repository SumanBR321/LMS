import Link from 'next/link';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/Button';

export default function NotFoundPage() {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-canvas)] py-20">
        <div className="mx-auto max-w-[480px] px-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            404 · Not Found
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--text-heading)]">
            Page not found
          </h1>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            The page you requested does not exist or may have been moved.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/">
              <Button variant="primary" size="md">
                Go to home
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
