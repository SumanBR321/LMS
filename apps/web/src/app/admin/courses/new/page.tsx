'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { adminErrorMessage, createCourse } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

export default function AdminNewCoursePage() {
  const router = useRouter();
  const [title, setTitle] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      router.push(`/admin/courses/${await createCourse(title)}`);
    } catch (err) {
      setError(adminErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="New Course" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <div className="space-y-1">
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to courses</span>
          </Link>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Create course</h2>
        </div>
        <Card className="max-w-[640px]">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <FormAlert message={error} className="" />}
            <Input
              label="Course title"
              name="title"
              required
              minLength={2}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cybersecurity & Ethical Hacking"
              helperText="You can change this later. The course starts as a draft that only administrators see."
            />
            <Button type="submit" variant="primary" size="md" loading={saving}>
              Create draft
            </Button>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}
