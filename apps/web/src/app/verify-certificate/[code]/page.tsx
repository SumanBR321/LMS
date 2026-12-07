import { Suspense } from 'react';
import Link from 'next/link';
import { CheckCircle2, XCircle, HelpCircle } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const SAMPLE_CERTIFICATES: Record<
  string,
  {
    status: 'issued' | 'revoked';
    recipientName: string;
    courseTitle: string;
    issuedAt: string;
    certificateNo: string;
  }
> = {
  'demo-valid-code': {
    status: 'issued',
    recipientName: 'Jeethendra Reddy',
    courseTitle: 'Cybersecurity & Ethical Hacking',
    issuedAt: '18 Nov 2026',
    certificateNo: 'JSK-2026-000123',
  },
  'demo-revoked-code': {
    status: 'revoked',
    recipientName: 'Sample Learner',
    courseTitle: 'AI & Machine Learning Fundamentals',
    issuedAt: '02 Oct 2026',
    certificateNo: 'JSK-2026-000084',
  },
};

async function CertificateVerificationResult({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decoded = decodeURIComponent(code);
  const record = SAMPLE_CERTIFICATES[decoded];

  if (!record) {
    return (
      <Card>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HelpCircle className="h-7 w-7 text-[var(--slate-500)]" aria-hidden="true" />
            <h1 className="text-xl font-semibold text-[var(--text-heading)]">
              Certificate Not Found
            </h1>
          </div>
          <Badge variant="neutral">Not found</Badge>
        </div>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          No certificate matched the provided verification code. Please check the code and try again.
        </p>
        <div className="mt-6">
          <Link href="/verify-certificate">
            <Button variant="secondary" size="md">
              Check another code
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {record.status === 'issued' ? (
            <CheckCircle2 className="h-7 w-7 text-[#0A7C34]" aria-hidden="true" />
          ) : (
            <XCircle className="h-7 w-7 text-[#DC2626]" aria-hidden="true" />
          )}
          <h1 className="text-xl font-semibold text-[var(--text-heading)]">
            Certificate Verification
          </h1>
        </div>
        <Badge variant={record.status === 'issued' ? 'success' : 'danger'}>
          {record.status === 'issued' ? 'Valid' : 'Revoked'}
        </Badge>
      </div>

      <dl className="mt-6 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-sm">
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-[var(--text-muted)]">Recipient</dt>
          <dd className="font-medium text-[var(--text-heading)]">{record.recipientName}</dd>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-[var(--text-muted)]">Course</dt>
          <dd className="font-medium text-[var(--text-heading)]">{record.courseTitle}</dd>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-[var(--text-muted)]">Issue date</dt>
          <dd className="font-medium text-[var(--text-heading)]">{record.issuedAt}</dd>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-[var(--text-muted)]">Certificate no.</dt>
          <dd className="font-mono text-[13px] text-[var(--text-heading)]">
            {record.certificateNo}
          </dd>
        </div>
      </dl>

      <p className="mt-6 text-xs text-[var(--text-muted)]">
        Issued by JASKRON Technologies Pvt Ltd.
      </p>
    </Card>
  );
}

export default function VerifyCertificateCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-canvas)] py-16">
        <div className="mx-auto max-w-[560px] px-4">
          <Suspense
            fallback={
              <Card>
                <div className="h-6 w-48 animate-pulse rounded bg-[var(--slate-200)]" />
                <div className="mt-4 h-24 animate-pulse rounded bg-[var(--slate-200)]" />
              </Card>
            }
          >
            <CertificateVerificationResult params={params} />
          </Suspense>
        </div>
      </section>
    </PublicLayout>
  );
}
