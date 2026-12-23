'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin/payments', label: 'Orders' },
  { href: '/admin/payments/events', label: 'Messages from Razorpay' },
];

export function PaymentTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Payments" className="flex border-b border-[var(--border-subtle)]">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={pathname === tab.href ? 'page' : undefined}
          className={[
            'flex h-11 items-center px-4 text-sm transition-colors duration-120',
            pathname === tab.href
              ? 'border-b-2 border-[var(--orange-600)] font-semibold text-[var(--text-heading)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]',
          ].join(' ')}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
