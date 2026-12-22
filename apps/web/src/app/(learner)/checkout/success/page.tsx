'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { CheckoutLayout } from '@/components/layout/CheckoutLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

function SuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('order') ?? 'ord_demo_2026_001';
  const itemTitle = searchParams.get('item') ?? 'Cybersecurity & Ethical Hacking';

  return (
    <div className="mx-auto max-w-[520px] py-8">
      <Card>
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0A7C34]">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-2xl font-semibold text-[var(--text-heading)]">
          You&apos;re enrolled
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Your payment has been verified and your course access is now active.
        </p>

        <dl className="mt-6 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)] text-sm">
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[var(--text-muted)]">Enrolled item</dt>
            <dd className="font-medium text-[var(--text-heading)]">{itemTitle}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[var(--text-muted)]">Order reference</dt>
            <dd className="font-mono text-[13px] text-[var(--text-heading)]">{orderId}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[var(--text-muted)]">Status</dt>
            <dd className="font-semibold text-[#0A7C34]">Paid &amp; Active</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/my-courses" className="flex-1">
            <Button variant="primary" size="lg" className="w-full">
              Start learning
            </Button>
          </Link>
          <Link href="/orders" className="flex-1">
            <Button variant="secondary" size="lg" className="w-full">
              View receipt
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <CheckoutLayout>
      <Suspense fallback={<div className="mx-auto h-64 max-w-[520px] animate-pulse rounded bg-[var(--slate-200)]" />}>
        <SuccessContent />
      </Suspense>
    </CheckoutLayout>
  );
}
