'use client';

import * as React from 'react';
import { Mail, Phone, MapPin, Clock, CheckCircle2 } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function ContactPage() {
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitted(true);
  };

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
          </div>

          <aside className="lg:col-span-5">
            <Card>
              <h2 className="text-lg font-semibold text-[var(--text-heading)]">
                Support details
              </h2>
              <ul className="mt-5 space-y-4 text-sm text-[var(--text-body)]">
                <li className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[var(--text-heading)]">Email</p>
                    <p className="text-[var(--text-secondary)]">support@jaskronlearning.com</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[var(--text-heading)]">Phone</p>
                    <p className="text-[var(--text-secondary)]">+91 80 0000 0000</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[var(--text-heading)]">Working hours</p>
                    <p className="text-[var(--text-secondary)]">Monday – Saturday, 9:30 AM – 6:30 PM IST</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[var(--text-heading)]">Office</p>
                    <p className="text-[var(--text-secondary)]">JASKRON Technologies Pvt Ltd, Bengaluru, India</p>
                  </div>
                </li>
              </ul>
            </Card>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}
