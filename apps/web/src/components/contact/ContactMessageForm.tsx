'use client';

import * as React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select, Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { ApiError } from '@/lib/api-client';
import { authErrorMessage } from '@/lib/auth-api';
import { CONTACT_TOPICS, sendContactMessage } from '@/lib/contact-api';

export function ContactMessageForm() {
  const [sent, setSent] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '');
    setSending(true);
    setError(null);
    try {
      await sendContactMessage({
        name: text('name'),
        email: text('email'),
        phone: text('phone'),
        topic: text('topic'),
        message: text('message'),
        website: text('website'),
      });
      setSent(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'RATE_LIMITED' ? err.message : authErrorMessage(err),
      );
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <Card>
        <div role="status" className="py-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0A7C34]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-[var(--text-heading)]">Message received</h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Thank you for writing. We will answer by email.
          </p>
          <Button variant="secondary" size="md" className="mt-6" onClick={() => setSent(false)}>
            Send another message
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <form onSubmit={(e) => void submit(e)} className="space-y-5">
        <Input label="Full name" name="name" autoComplete="name" required minLength={2} maxLength={120} />
        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={200}
          placeholder="you@example.com"
        />
        <Input
          label="Mobile number"
          name="phone"
          type="tel"
          autoComplete="tel"
          pattern="[0-9+() \-]*"
          title="Digits, spaces and + only"
          maxLength={25}
          helperText="Optional. Helpful for questions about a payment."
        />
        <Select label="Subject" name="topic">
          {Object.entries(CONTACT_TOPICS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Textarea
          label="Message"
          name="message"
          required
          rows={5}
          minLength={5}
          maxLength={3000}
          placeholder="How can we help?"
        />
        {/* People never see this field. Bots fill it in, which gives them away. */}
        <div className="hidden" aria-hidden="true">
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        {error && <FormAlert message={error} className="" />}
        <Button type="submit" variant="primary" size="lg" loading={sending}>
          Send message
        </Button>
      </form>
    </Card>
  );
}
