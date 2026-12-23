import { Suspense } from 'react';
import { CertificateResult } from '@/components/course/CertificateResult';
import { PublicLayout } from '@/components/layout/PublicLayout';

interface PageProps {
  params: Promise<{ code: string }>;
}

async function Loader({ params }: PageProps) {
  const { code } = await params;
  return <CertificateResult code={decodeURIComponent(code)} />;
}

export default function VerifyCertificateCodePage({ params }: PageProps) {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-canvas)] py-16">
        <div className="mx-auto max-w-[560px] px-4">
          <Suspense
            fallback={
              <div className="h-48 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)]" />
            }
          >
            <Loader params={params} />
          </Suspense>
        </div>
      </section>
    </PublicLayout>
  );
}
