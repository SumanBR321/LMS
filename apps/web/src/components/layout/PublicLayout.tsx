'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useSession } from '@/components/auth/SessionProvider';
import { homePathFor } from '@/lib/auth-api';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/courses', label: 'Courses' },
  { href: '/bundles', label: 'Bundles' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
];

function DesktopNavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
      {navLinks.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={[
              'py-1 text-sm font-medium transition-colors duration-120',
              active
                ? 'border-b-2 border-[var(--orange-600)] text-[var(--text-heading)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]',
            ].join(' ')}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-surface)] text-[var(--text-body)]">
      <header className="sticky top-0 z-10 h-[72px] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-4 md:px-6">
          <Link href="/" className="text-lg font-semibold tracking-tight text-[var(--text-heading)]">
            JASKRON <span className="text-[var(--orange-700)]">Learn</span>
          </Link>

          <Suspense
            fallback={
              <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
                {navLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="py-1 text-sm font-medium text-[var(--text-secondary)]"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            }
          >
            <DesktopNavLinks />
          </Suspense>

          <div className="hidden items-center gap-3 lg:flex">
            {user ? (
              <Link href={homePathFor(user)}>
                <Button variant="primary" size="md">
                  Go to dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="md">
                    Log in
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="primary" size="md">
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-heading)] hover:bg-[var(--slate-100)] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 lg:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-3">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="py-1.5 text-sm font-medium text-[var(--text-heading)]"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
                {user ? (
                  <Link href={homePathFor(user)} onClick={() => setMobileOpen(false)}>
                    <Button variant="primary" size="md" className="w-full">
                      Go to dashboard
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link href="/login" onClick={() => setMobileOpen(false)}>
                      <Button variant="secondary" size="md" className="w-full">
                        Log in
                      </Button>
                    </Link>
                    <Link href="/register" onClick={() => setMobileOpen(false)}>
                      <Button variant="primary" size="md" className="w-full">
                        Register
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[var(--bg-inverse-deep)] text-[var(--slate-300)]">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-12 md:grid-cols-4 md:px-6">
          <div>
            <p className="text-base font-semibold text-[var(--white)]">JASKRON Learn</p>
            <p className="mt-2 text-sm text-[var(--slate-400)]">
              Practical technology courses, bundles, and certifications.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--white)]">Platform</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/courses" className="hover:text-[var(--white)] hover:underline">Courses</Link></li>
              <li><Link href="/bundles" className="hover:text-[var(--white)] hover:underline">Bundles</Link></li>
              <li><Link href="/verify-certificate" className="hover:text-[var(--white)] hover:underline">Verify Certificate</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--white)]">Company</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-[var(--white)] hover:underline">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-[var(--white)] hover:underline">Contact</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--white)]">Legal</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/terms" className="hover:text-[var(--white)] hover:underline">Terms</Link></li>
              <li><Link href="/privacy" className="hover:text-[var(--white)] hover:underline">Privacy Policy</Link></li>
              <li><Link href="/refund-policy" className="hover:text-[var(--white)] hover:underline">Refund Policy</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[var(--border-inverse)]">
          <div className="mx-auto max-w-[1200px] px-4 py-4 text-xs text-[var(--slate-400)] md:px-6">
            © 2026 JASKRON Technologies Pvt Ltd. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
