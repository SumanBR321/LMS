'use client';

import * as React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

/** Still a demo: nothing is sent or stored yet. */
export function ContactMessageForm() {
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <Card>
      {submitted ? (
        <div className="py-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0A7C34]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-[var(--text-heading)]">
            Message received
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Thank you for reaching out. Our support team will respond within one business day.
          </p>
          <div className="mt-6">
            <Button variant="secondary" size="md" onClick={() => setSubmitted(false)}>
              Send another message
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input label="Full name" name="name" required placeholder="Your full name" />
          <Input
            label="Email address"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
          />
          <Input
            label="Mobile number"
            name="phone"
            type="tel"
            placeholder="+91 98765 43210"
            helperText="Optional — helpful for payment or enrollment inquiries"
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="contact-subject"
              className="text-sm font-medium text-[var(--text-heading)]"
            >
              Subject
            </label>
            <select
              id="contact-subject"
              name="subject"
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)] focus:border-[var(--orange-600)] focus:outline-none"
            >
              <option value="courses">Course inquiry</option>
              <option value="payments">Payments &amp; billing</option>
              <option value="certificates">Certificates</option>
              <option value="technical">Technical support</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="contact-message"
              className="text-sm font-medium text-[var(--text-heading)]"
            >
              Message <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="contact-message"
              name="message"
              required
              rows={4}
              placeholder="How can we help?"
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-heading)] placeholder:text-[var(--text-muted)] focus:border-[var(--orange-600)] focus:outline-none"
            />
          </div>

          <Button type="submit" variant="primary" size="lg">
            Send message
          </Button>
        </form>
      )}
    </Card>
  );
}
