import * as React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';

export function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-body)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-6">
          <Link href="/" className="text-lg font-semibold tracking-tight text-[var(--text-heading)]">
            JASKRON <span className="text-[var(--orange-600)]">Learn</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <Lock className="h-3.5 w-3.5 text-[#0A7C34]" aria-hidden="true" />
            <span>Secure checkout</span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 md:px-6 md:py-10">
        {children}
      </main>
    </div>
  );
}
