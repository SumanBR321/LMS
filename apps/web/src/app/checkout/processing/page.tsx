'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { CheckoutLayout } from '@/components/layout/CheckoutLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

function ProcessingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get('order') ?? 'ord_demo_2026_001';
  const itemTitle = searchParams.get('item') ?? 'Cybersecurity & Ethical Hacking';
  const [timedOut, setTimedOut] = React.useState(false);

  React.useEffect(() => {
    // In production: poll GET /api/v1/orders/:id until webhook updates status to 'paid' or 'failed'.
    const timeoutTimer = window.setTimeout(() => {
      setTimedOut(true);
    }, 45000);
    return () => window.clearTimeout(timeoutTimer);
  }, []);

  return (
    <div className="mx-auto max-w-[480px] py-8">
      <Card className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--slate-100)] text-[var(--orange-600)]">
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-2xl font-semibold text-[var(--text-heading)]">
          Confirming your payment
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
          Waiting for verified payment confirmation from Razorpay for{' '}
          <span className="font-medium text-[var(--text-heading)]">{itemTitle}</span>. You can safely close this page — we&apos;ll email you once your enrollment is active.
        </p>

        <p className="mt-4 font-mono text-xs text-[var(--text-muted)]">Order: {orderId}</p>

        {timedOut && (
          <div className="mt-5 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[#FDE68A] bg-[#FEF9C3] p-3 text-left text-xs text-[#854D0E]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Confirmation is taking longer than usual. Click &ldquo;Check status&rdquo; or{' '}
              <Link href="/contact" className="font-semibold underline">
                contact support
              </Link>
              .
            </span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <Button
            variant="secondary"
            size="md"
            onClick={() =>
              router.push(
                `/checkout/success?order=${encodeURIComponent(orderId)}&item=${encodeURIComponent(itemTitle)}`,
              )
            }
          >
            Check status (Preview confirmed)
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push(`/checkout/failed?order=${encodeURIComponent(orderId)}`)}
          >
            Preview failed state
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default function CheckoutProcessingPage() {
  return (
    <CheckoutLayout>
      <Suspense fallback={<div className="mx-auto h-64 max-w-[480px] animate-pulse rounded bg-[var(--slate-200)]" />}>
        <ProcessingContent />
      </Suspense>
    </CheckoutLayout>
  );
}
