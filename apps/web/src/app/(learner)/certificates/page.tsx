'use client';

import Link from 'next/link';
import { Award, ExternalLink } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';
import { LoadState } from '@/components/learner/LoadState';
import { formatDate } from '@/lib/catalog-format';
import type { MyCertificate } from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

export default function CertificatesPage() {
  const { data, error, reload } = useApi<{ certificates: MyCertificate[] }>('/me/certificates');

  return (
    <DashboardShell title="Certificates" navItems={LEARNER_NAV_ITEMS}>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">My Certificates</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            View your completion certificates or share their public verification links.
          </p>
        </div>

        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : data.certificates.length === 0 ? (
          <EmptyState
            icon={<Award className="h-8 w-8" aria-hidden="true" />}
            title="No certificates yet"
            description="Certificates issued to you for completed courses will appear here."
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {data.certificates.map((cert) => (
              <Card key={cert.id}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-700)]">
                    <Award className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <Badge variant="success">Issued</Badge>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[var(--text-heading)]">
                  {cert.course.title}
                </h3>
                <dl className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
                  <div>
                    <dt className="inline">Issued: </dt>
                    <dd className="inline">{formatDate(cert.issuedAt)}</dd>
                  </div>
                  <div>
                    <dt className="inline">Certificate no.: </dt>
                    <dd className="inline font-mono text-[var(--text-heading)]">
                      {cert.certificateNo}
                    </dd>
                  </div>
                </dl>
                <div className="mt-5 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-4">
                  <Link href={`/verify-certificate/${cert.verificationCode}`}>
                    <Button variant="secondary" size="md" leadingIcon={<ExternalLink className="h-4 w-4" />}>
                      Verify page
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

