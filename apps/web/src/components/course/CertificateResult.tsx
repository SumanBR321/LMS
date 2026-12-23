'use client';

import Link from 'next/link';
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { LoadState } from '@/components/learner/LoadState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';

interface VerifiedCertificate {
  certificateNo: string;
  status: 'issued' | 'revoked';
  issuedAt: string;
  recipientName: string;
  courseTitle: string;
}

/** Asked from the visitor's own browser, so the API can limit how fast one person tries codes. */
export function CertificateResult({ code }: { code: string }) {
  const { data, error, reload } = useApi<{ certificate: VerifiedCertificate }>(
    `/certificates/verify/${encodeURIComponent(code)}`,
  );

  if (error instanceof ApiError && error.status === 404) {
    return (
      <Card>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HelpCircle className="h-7 w-7 text-[var(--slate-500)]" aria-hidden="true" />
            <h1 className="text-xl font-semibold text-[var(--text-heading)]">Certificate not found</h1>
          </div>
          <Badge variant="neutral">Not found</Badge>
        </div>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          No certificate has this code. Check it and try again.
        </p>
        <Link href="/verify-certificate">
          <Button variant="secondary" size="md" className="mt-6">
            Check another code
          </Button>
        </Link>
      </Card>
    );
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { certificate } = data;
  const valid = certificate.status === 'issued';
  const facts: [string, string][] = [
    ['Recipient', certificate.recipientName],
    ['Course', certificate.courseTitle],
    ['Issue date', formatDate(certificate.issuedAt)],
    ['Certificate no.', certificate.certificateNo],
  ];
  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {valid ? (
            <CheckCircle2 className="h-7 w-7 text-[#0A7C34]" aria-hidden="true" />
          ) : (
            <XCircle className="h-7 w-7 text-[#DC2626]" aria-hidden="true" />
          )}
          <h1 className="text-xl font-semibold text-[var(--text-heading)]">Certificate check</h1>
        </div>
        <Badge variant={valid ? 'success' : 'danger'}>{valid ? 'Valid' : 'Withdrawn'}</Badge>
      </div>
      {!valid && (
        <p className="mt-3 text-sm text-[#7F1D1D]">
          This certificate was withdrawn and is no longer valid.
        </p>
      )}
      <dl className="mt-6 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3">
            <dt className="text-[var(--text-muted)]">{label}</dt>
            <dd className="min-w-0 text-right font-medium break-words text-[var(--text-heading)]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-xs text-[var(--text-muted)]">Issued by JASKRON Technologies Pvt Ltd.</p>
    </Card>
  );
}
