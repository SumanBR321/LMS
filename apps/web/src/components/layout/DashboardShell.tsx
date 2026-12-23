'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import { useSession } from '@/components/auth/SessionProvider';
import { plural } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export interface DashboardShellProps {
  title: string;
  navItems: NavItem[];
  /** Unread notifications, when the page itself knows. Otherwise the bell asks the API. */
  unread?: number;
  children: React.ReactNode;
}

function SidebarNav({
  navItems,
  onNavigate,
}: {
  navItems: NavItem[];
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  // The closest match wins, so /admin is not also marked while on /admin/courses.
  const activeHref = navItems
    .map((item) => item.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <nav aria-label="Dashboard" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {navItems.map((item) => {
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={[
              'flex h-10 items-center justify-between rounded-[var(--radius-md)] px-3 text-sm transition-colors duration-120',
              active
                ? 'bg-[var(--action-bg)] font-semibold text-[var(--white)]'
                : 'font-medium text-[var(--slate-300)] hover:bg-[var(--navy-800)] hover:text-[var(--white)]',
            ].join(' ')}
          >
            <span className="flex items-center gap-3">
              {item.icon}
              <span>{item.label}</span>
            </span>
            {item.badge !== undefined && item.badge > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--orange-700)] px-1.5 text-[11px] font-semibold text-[var(--white)]">
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Links to the learner's notifications, with the number of unread ones. */
function NotificationBell({ unread }: { unread?: number }) {
  const { data } = useApi<{ unread: number }>('/me/notifications/unread');
  const count = unread ?? data?.unread ?? 0;
  return (
    <Link
      href="/notifications"
      aria-label={count > 0 ? `Notifications, ${plural(count, 'unread message')}` : 'Notifications'}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--slate-100)]"
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--orange-700)] px-1 text-[11px] font-semibold tabular-nums text-[var(--white)]"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}

export function DashboardShell({
  title,
  navItems,
  unread,
  children,
}: DashboardShellProps) {
  const { user, signOut } = useSession();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [signOutFailed, setSignOutFailed] = React.useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      await signOut();
    } catch {
      setSignOutFailed(true);
      setSigningOut(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--bg-inverse)] text-[var(--slate-300)]">
      <div className="flex h-16 items-center justify-between border-b border-[var(--border-inverse)] px-5">
        <Link href="/" className="text-base font-semibold text-[var(--white)]">
          JASKRON <span className="text-[var(--accent-on-dark)]">Learn</span>
        </Link>
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setDrawerOpen(false)}
          className="text-[var(--slate-300)] hover:text-[var(--white)] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <Suspense fallback={<div className="flex-1 px-3 py-4" />}>
        <SidebarNav navItems={navItems} onNavigate={() => setDrawerOpen(false)} />
      </Suspense>

      <div className="border-t border-[var(--border-inverse)] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--white)]">{user?.fullName}</p>
            <p className="truncate text-xs capitalize text-[var(--slate-400)]">{user?.role}</p>
          </div>
          <button
            type="button"
            aria-label="Log out"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="disabled:opacity-50 inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--slate-300)] hover:bg-[var(--navy-800)] hover:text-[var(--white)]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        {signOutFailed && (
          <p role="alert" className="mt-2 text-xs text-[var(--white)]">
            Could not log out. Check your connection and try again.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-body)]">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block print:hidden">{sidebarContent}</aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-[var(--overlay)]" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-50 w-64 max-w-[80vw]">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex print:hidden h-16 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open sidebar"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-heading)] hover:bg-[var(--slate-100)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-semibold text-[var(--text-heading)]">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            {user?.role === 'learner' && <NotificationBell unread={unread} />}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 md:p-6 xl:p-8">{children}</main>
      </div>
    </div>
  );
}
