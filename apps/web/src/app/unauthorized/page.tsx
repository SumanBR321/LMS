import Link from 'next/link';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/Button';

export default function UnauthorizedPage() {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-canvas)] py-20">
        <div className="mx-auto max-w-[480px] px-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            401 · Unauthorized
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--text-heading)]">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            Please log in with your account to access this page.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/login">
              <Button variant="primary" size="md">
                Log in
              </Button>
            </Link>
            <Link href="/">
              <Button variant="secondary" size="md">
                Go to home
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
