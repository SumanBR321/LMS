import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Mail, Phone, MapPin, Clock, type LucideIcon } from 'lucide-react';
import { ContactMessageForm } from '@/components/contact/ContactMessageForm';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { getContactDetails } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Contact Us | JASKRON Learning Platform',
  description: 'Questions about courses, enrollments, payments or certificates.',
};

/** Administrators fill these in under Settings. Empty ones are left out. */
async function SupportDetails() {
  const contact = await getContactDetails();
  const address = contact?.address && `JASKRON Technologies Pvt Ltd\n${contact.address}`;
  const details: [LucideIcon, string, string | null | undefined, string?][] = [
    [Mail, 'Email', contact?.supportEmail, `mailto:${contact?.supportEmail}`],
    [Phone, 'Phone', contact?.supportPhone, `tel:${contact?.supportPhone?.replace(/[^+\d]/g, '')}`],
    [Clock, 'Working hours', contact?.supportHours],
    [MapPin, 'Office', address],
  ];
  const shown = details.filter(([, , value]) => value);
  if (shown.length === 0) return null;
  return (
    <Card>
      <h2 className="text-lg font-semibold text-[var(--text-heading)]">Support details</h2>
      <ul className="mt-5 space-y-4 text-sm text-[var(--text-body)]">
        {shown.map(([Icon, label, value, href]) => (
          <li key={label} className="flex items-start gap-3">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-[var(--text-heading)]">{label}</p>
              {href ? (
                <a href={href} className="break-words text-[var(--text-link)] hover:underline">
                  {value}
                </a>
              ) : (
                <p className="whitespace-pre-line break-words text-[var(--text-secondary)]">{value}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function ContactPage() {
  return (
    <PublicLayout>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] py-10">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <h1 className="text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
            Contact Us
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Questions about courses, enrollments, payments, or certificates? Send us a message.
          </p>
        </div>
      </section>

      <section className="bg-[var(--bg-canvas)] py-12">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 md:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ContactMessageForm />
          </div>
          <aside className="lg:col-span-5">
            <Suspense
              fallback={
                <div className="h-56 animate-pulse rounded-[var(--radius-lg)] bg-[var(--slate-200)]" />
              }
            >
              <SupportDetails />
            </Suspense>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}
