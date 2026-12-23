import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">{title}</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span>{children}</span>
    </Link>
  );
}

export function NotFoundState({ title, href, back }: { title: string; href: string; back: string }) {
  return (
    <EmptyState
      icon={<SearchX className="h-8 w-8" aria-hidden="true" />}
      title={title}
      description="It may have been deleted."
      action={
        <Link href={href}>
          <Button variant="primary" size="md">
            {back}
          </Button>
        </Link>
      }
    />
  );
}

/** Says that something was saved or done. */
export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-[var(--radius-md)] border border-[#BBF7D0] bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#003D1B]"
    >
      {children}
    </p>
  );
}
