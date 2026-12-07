'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Award } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function VerifyCertificateIndexPage() {
  const router = useRouter();
  const [code, setCode] = React.useState('');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (trimmed) {
      router.push(`/verify-certificate/${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <PublicLayout>
      <section className="bg-[var(--bg-canvas)] py-16">
        <div className="mx-auto max-w-[560px] px-4">
          <Card>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--slate-100)] text-[var(--navy-700)]">
              <Award className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl font-semibold text-[var(--text-heading)]">
              Verify a Certificate
            </h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Enter the verification code printed on a JASKRON Learning Platform certificate to check its authenticity.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                label="Verification code"
                name="code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter verification code"
              />
              <Button type="submit" variant="primary" size="lg" className="w-full">
                Verify certificate
              </Button>
            </form>
          </Card>
        </div>
      </section>
    </PublicLayout>
  );
}
