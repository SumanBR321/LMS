import Link from 'next/link';
import { Award, Download, ExternalLink } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LEARNER_NAV_ITEMS } from '@/lib/learner-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LEARNER_CERTIFICATES } from '@/lib/mock-learner';

export default function CertificatesPage() {
  return (
    <DashboardShell title="Certificates" navItems={LEARNER_NAV_ITEMS} userName="Jeethendra Reddy">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">My Certificates</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Download verified completion certificates or share public verification links.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {LEARNER_CERTIFICATES.map((cert) => (
            <Card key={cert.id}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-700)]">
                  <Award className="h-6 w-6" aria-hidden="true" />
                </div>
                <Badge variant="success">Issued</Badge>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--text-heading)]">
                {cert.courseTitle}
              </h3>
              <dl className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
                <div>
                  <span className="text-[var(--text-muted)]">Issued: </span>
                  <span>{cert.issuedAt}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Certificate no.: </span>
                  <span className="font-mono text-[var(--text-heading)]">{cert.certificateNo}</span>
                </div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-4">
                <Button variant="primary" size="md" leadingIcon={<Download className="h-4 w-4" />}>
                  Download PDF
                </Button>
                <Link href={`/verify-certificate/${cert.verificationCode}`}>
                  <Button variant="secondary" size="md" leadingIcon={<ExternalLink className="h-4 w-4" />}>
                    Verify page
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}

