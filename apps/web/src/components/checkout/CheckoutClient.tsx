'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Lock, Tag, X } from 'lucide-react';
import { useSession } from '@/components/auth/SessionProvider';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { authErrorMessage } from '@/lib/auth-api';
import { checkCoupon, type CouponQuote } from '@/lib/checkout-api';
import { formatInrFromPaise } from '@jaskron/shared';

export interface CheckoutItemProps {
  itemType: 'course' | 'bundle';
  id: string;
  slug: string;
  title: string;
  pricePaise: number;
  includedCourses?: string[];
}

export function CheckoutClient({ item }: { item: CheckoutItemProps }) {
  const router = useRouter();
  const { user } = useSession();
  const [couponInput, setCouponInput] = React.useState('');
  const [coupon, setCoupon] = React.useState<CouponQuote | null>(null);
  const [couponError, setCouponError] = React.useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = React.useState(false);
  const [acceptedTerms, setAcceptedTerms] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  // With a coupon, all three amounts come from the server's answer, so they always add up.
  const subtotalPaise = coupon?.subtotalPaise ?? item.pricePaise;
  const discountPaise = coupon?.discountPaise ?? 0;
  const totalPaise = coupon?.totalPaise ?? item.pricePaise;

  const handleApplyCoupon = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = couponInput.trim();
    if (!code) return;
    setCouponError(null);
    setCheckingCoupon(true);
    try {
      setCoupon(await checkCoupon({ itemType: item.itemType, itemId: item.id }, code));
    } catch (err) {
      setCouponError(authErrorMessage(err));
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handlePayNow = () => {
    if (submitting || !acceptedTerms) return;
    setSubmitting(true);
    // In production: POST /orders -> server creates Razorpay order -> opens Razorpay Checkout -> navigates to /checkout/processing?order=...
    const demoOrderId = 'ord_demo_2026_001';
    router.push(`/checkout/processing?order=${encodeURIComponent(demoOrderId)}&item=${encodeURIComponent(item.title)}`);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left 7 columns */}
      <div className="space-y-6 lg:col-span-7">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Order summary
          </p>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--navy-800)] text-xs font-medium text-[var(--slate-300)]">
              {item.itemType === 'bundle' ? 'Bundle' : 'Course'}
            </div>
            <div className="min-w-0 flex-1">
              <Badge variant={item.itemType === 'bundle' ? 'brand' : 'info'}>
                {item.itemType === 'bundle' ? 'Bundle' : 'Course'}
              </Badge>
              <h1 className="mt-2 text-lg font-semibold text-[var(--text-heading)]">
                {item.title}
              </h1>
              {item.includedCourses && item.includedCourses.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
                  {item.includedCourses.map((courseTitle) => (
                    <li key={courseTitle} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-[#0A7C34]" aria-hidden="true" />
                      <span>{courseTitle}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-base font-semibold tabular-nums text-[var(--text-heading)]">
              {item.pricePaise === 0 ? 'Free' : formatInrFromPaise(item.pricePaise)}
            </p>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[var(--text-heading)]">Your details</h2>
            <Link
              href="/profile"
              className="text-xs font-medium text-[var(--text-link)] hover:underline"
            >
              Edit in profile
            </Link>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Name</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-heading)]">{user?.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Email</dt>
              <dd className="mt-0.5 font-medium break-words text-[var(--text-heading)]">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Mobile</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-[var(--text-heading)]">
                {user?.phone ? `+91 ${user.phone}` : 'Not added'}
              </dd>
            </div>
          </dl>
        </Card>

        {item.pricePaise > 0 && (
          <Card>
            <h2 className="text-base font-semibold text-[var(--text-heading)]">Have a coupon?</h2>
            {coupon ? (
              <div className="mt-3 flex items-center justify-between rounded-[var(--radius-md)] border border-[#BBF7D0] bg-[#ECFDF5] px-3 py-2 text-sm text-[#003D1B]">
                <span className="flex items-center gap-2 font-medium">
                  <Tag className="h-4 w-4 text-[#0A7C34]" aria-hidden="true" />
                  <span>
                    Coupon <span className="font-mono">{coupon.code}</span> applied (-
                    {formatInrFromPaise(coupon.discountPaise)})
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="Remove coupon"
                  onClick={() => {
                    setCoupon(null);
                    setCouponInput('');
                  }}
                  className="text-[#003D1B] hover:opacity-75"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleApplyCoupon(e)} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter coupon code"
                  aria-label="Coupon code"
                  maxLength={40}
                  autoComplete="off"
                  className="h-10 flex-1 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm uppercase text-[var(--text-heading)] placeholder:normal-case placeholder:text-[var(--text-muted)] focus:border-[var(--orange-600)] focus:outline-none"
                />
                <Button type="submit" variant="secondary" size="md" loading={checkingCoupon}>
                  Apply
                </Button>
              </form>
            )}
            {couponError && <p role="alert" className="mt-2 text-xs font-medium text-[#B91C1C]">{couponError}</p>}
          </Card>
        )}
      </div>

      {/* Right 5 columns: sticky payment summary */}
      <aside className="lg:sticky lg:top-8 lg:col-span-5">
        <Card>
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">Payment summary</h2>

          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-[var(--text-secondary)]">Subtotal</dt>
              <dd className="tabular-nums text-[var(--text-heading)]">
                {formatInrFromPaise(subtotalPaise)}
              </dd>
            </div>
            {discountPaise > 0 && (
              <div className="flex justify-between text-[#0A7C34]">
                <dt>Coupon discount</dt>
                <dd className="tabular-nums">-{formatInrFromPaise(discountPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[var(--text-secondary)]">Taxes</dt>
              <dd className="text-[var(--text-secondary)]">Included</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-4">
            <span className="text-base font-semibold text-[var(--text-heading)]">
              Estimated total
            </span>
            <span className="text-2xl font-semibold tabular-nums text-[var(--text-heading)]">
              {totalPaise === 0 ? 'Free' : formatInrFromPaise(totalPaise)}
            </span>
          </div>

          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Final payable amount is verified and locked by the server when creating your Razorpay order.
          </p>

          <label className="mt-5 flex items-start gap-2.5 text-xs leading-5 text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)]"
            />
            <span>
              I agree to the{' '}
              <Link href="/terms" className="text-[var(--text-link)] hover:underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/refund-policy" className="text-[var(--text-link)] hover:underline">
                Refund Policy
              </Link>
              .
            </span>
          </label>

          <div className="mt-5">
            <Button
              type="button"
              variant="primary"
              size="lg"
              loading={submitting}
              disabled={!acceptedTerms}
              onClick={handlePayNow}
              className="w-full"
            >
              {totalPaise === 0 ? 'Complete Free Enrollment' : `Pay ${formatInrFromPaise(totalPaise)}`}
            </Button>
          </div>

          <p className="mt-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Payments processed securely by Razorpay. UPI, cards and net banking accepted.</span>
          </p>
        </Card>
      </aside>
    </div>
  );
}
