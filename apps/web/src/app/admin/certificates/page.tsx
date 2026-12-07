'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface AdminCertRow {
  id: string;
  certificateNo: string;
  learner: string;
  course: string;
  issuedAt: string;
  status: 'issued' | 'revoked';
}

const INITIAL_CERTS: AdminCertRow[] = [
  {
    id: 'c1',
    certificateNo: 'JSK-2026-000123',
    learner: 'Jeethendra Reddy',
    course: 'AI & Machine Learning Fundamentals',
    issuedAt: '18 Nov 2026',
    status: 'issued',
  },
  {
    id: 'c2',
    certificateNo: 'JSK-2026-000084',
    learner: 'Amina Farooq',
    course: 'Cybersecurity & Ethical Hacking',
    issuedAt: '02 Oct 2026',
    status: 'issued',
  },
];

export default function AdminCertificatesPage() {
  const [certs, setCerts] = React.useState(INITIAL_CERTS);

  const toggleStatus = (id: string) => {
    setCerts((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, status: c.status === 'issued' ? 'revoked' : 'issued' } : c,
      ),
    );
  };

  return (
    <DashboardShell
      title="Certificates"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
              Certificate Management
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Issue, inspect, or revoke learner completion certificates.
            </p>
          </div>
          <Button variant="primary" size="md" leadingIcon={<Plus className="h-4 w-4" />}>
            Manual Issue
          </Button>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Certificate no.</th>
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Issued</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {certs.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[var(--text-heading)]">
                      {c.certificateNo}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-body)]">{c.learner}</td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{c.course}</td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{c.issuedAt}</td>
                    <td className="px-5 py-3.5">
                      <Badge variant={c.status === 'issued' ? 'success' : 'danger'} className="capitalize">
                        {c.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant={c.status === 'issued' ? 'destructive' : 'secondary'}
                        size="sm"
                        onClick={() => toggleStatus(c.id)}
                      >
                        {c.status === 'issued' ? 'Revoke' : 'Reissue'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
