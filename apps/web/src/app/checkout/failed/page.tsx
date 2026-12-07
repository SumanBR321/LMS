'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { XCircle } from 'lucide-react';
import { CheckoutLayout } from '@/components/layout/CheckoutLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

function FailedContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('order') ?? 'ord_demo_2026_001';

  return (
    <div className="mx-auto max-w-[480px] py-8">
      <Card>
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1F2] text-[#DC2626]">
          <XCircle className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-2xl font-semibold text-[var(--text-heading)]">
          Payment unsuccessful
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
          We could not confirm your payment for order{' '}
          <span className="font-mono text-xs text-[var(--text-heading)]">{orderId}</span>. If any amount was deducted from your account, it is automatically reversed by your bank within 5–7 working days.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/courses" className="flex-1">
            <Button variant="primary" size="lg" className="w-full">
              Try again
            </Button>
          </Link>
          <Link href="/contact" className="flex-1">
            <Button variant="secondary" size="lg" className="w-full">
              Contact support
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default function CheckoutFailedPage() {
  return (
    <CheckoutLayout>
      <Suspense fallback={<div className="mx-auto h-56 max-w-[480px] animate-pulse rounded bg-[var(--slate-200)]" />}>
        <FailedContent />
      </Suspense>
    </CheckoutLayout>
  );
}
