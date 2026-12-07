import * as React from 'react';
import Link from 'next/link';
import { ShieldCheck, Zap, Award } from 'lucide-react';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-surface)] lg:flex-row">
      {/* Left 45% navy-900 panel on desktop */}
      <aside className="bg-[var(--navy-900)] px-6 py-8 text-[var(--white)] lg:flex lg:w-[45%] lg:flex-col lg:justify-between lg:p-12">
        <div>
          <Link href="/" className="text-xl font-semibold tracking-tight text-[var(--white)]">
            JASKRON <span className="text-[var(--accent-on-dark)]">Learn</span>
          </Link>

          <div className="mt-8 hidden lg:block">
            <h1 className="text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--white)]">
              Learn at your own pace.
            </h1>
            <p className="mt-3 max-w-[38ch] text-base leading-7 text-[var(--slate-300)]">
              Access practical technology courses, track your progress, and earn verifiable completion certificates.
            </p>

            <ul className="mt-10 space-y-4 text-sm text-[var(--slate-300)]">
              <li className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--accent-on-dark)]" aria-hidden="true" />
                <span>Secure Payment via Razorpay (UPI, cards, net banking)</span>
              </li>
              <li className="flex items-center gap-3">
                <Zap className="h-5 w-5 shrink-0 text-[var(--accent-on-dark)]" aria-hidden="true" />
                <span>Instant Enrollment upon verified payment</span>
              </li>
              <li className="flex items-center gap-3">
                <Award className="h-5 w-5 shrink-0 text-[var(--accent-on-dark)]" aria-hidden="true" />
                <span>Get Certified with verifiable credentials</span>
              </li>
            </ul>
          </div>
        </div>

        <p className="hidden text-xs text-[var(--slate-400)] lg:block">
          © 2026 JASKRON Technologies Pvt Ltd
        </p>
      </aside>

      {/* Right 55% form area */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:w-[55%] lg:p-12">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
