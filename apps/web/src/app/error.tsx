'use client';

import * as React from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { ErrorState } from '@/components/ui/Feedback';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-[480px] px-4 py-20">
        <ErrorState message="This page could not be loaded." onRetry={retry} />
      </div>
    </PublicLayout>
  );
}
