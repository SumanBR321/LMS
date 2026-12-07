'use client';

import * as React from 'react';
import { Send } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function AdminNotificationsPage() {
  const [title, setTitle] = React.useState('');
  const [audience, setAudience] = React.useState('all');
  const [message, setMessage] = React.useState('');
  const [sentList, setSentList] = React.useState([
    {
      id: 'n1',
      title: 'Assignment 3 deadline extended',
      audience: 'Cybersecurity & Ethical Hacking',
      sentAt: '06 Dec 2026',
    },
  ]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setSentList((prev) => [
      { id: String(Date.now()), title: title.trim(), audience, sentAt: 'Just now' },
      ...prev,
    ]);
    setTitle('');
    setMessage('');
  };

  return (
    <DashboardShell
      title="Announcements"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">
            Compose Announcement
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Delivered via in-app notification bell and queued email.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Live Q&A scheduled this Saturday"
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="ann-aud" className="text-sm font-medium text-[var(--text-heading)]">
                Audience
              </label>
              <select
                id="ann-aud"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
              >
                <option value="all">All registered learners</option>
                <option value="Cybersecurity & Ethical Hacking">
                  Course: Cybersecurity &amp; Ethical Hacking
                </option>
                <option value="AI & Machine Learning Fundamentals">
                  Course: AI &amp; Machine Learning Fundamentals
                </option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="ann-msg" className="text-sm font-medium text-[var(--text-heading)]">
                Message <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                id="ann-msg"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your announcement..."
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-heading)] focus:border-[var(--orange-600)] focus:outline-none"
              />
            </div>

            <Button type="submit" variant="primary" size="md" leadingIcon={<Send className="h-4 w-4" />}>
              Send announcement
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-5">
          <h3 className="text-base font-semibold text-[var(--text-heading)]">
            Recent Announcements
          </h3>
          <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-sm">
            {sentList.map((item) => (
              <li key={item.id} className="py-3">
                <p className="font-medium text-[var(--text-heading)]">{item.title}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {item.audience} · {item.sentAt}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </DashboardShell>
  );
}
