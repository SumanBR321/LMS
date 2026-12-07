'use client';

import * as React from 'react';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ADMIN_COURSES } from '@/lib/mock-admin';
import { formatInrFromPaise } from '@jaskron/shared';

export default function AdminCoursesPage() {
  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'published' | 'draft'>('all');

  const filtered = ADMIN_COURSES.filter((c) => {
    const matchesQuery = c.title.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  return (
    <DashboardShell
      title="Courses"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Course Management</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Create, edit, publish, or archive courses. Courses with enrollments cannot be hard-deleted.
            </p>
          </div>
          <Link href="/admin/courses/new">
            <Button variant="primary" size="md" leadingIcon={<Plus className="h-4 w-4" />}>
              Create Course
            </Button>
          </Link>
        </div>

        <Card compact className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses..."
              aria-label="Search courses"
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-3 pl-9 text-sm text-[var(--text-heading)] focus:border-[var(--orange-600)] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
            aria-label="Filter by status"
            className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </Card>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">Enrollments</th>
                  <th className="px-5 py-3 text-right">Price</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((course) => (
                  <tr key={course.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3.5 font-semibold text-[var(--text-heading)]">
                      {course.title}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{course.category}</td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-[var(--text-heading)]">
                      {course.enrollments}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium tabular-nums text-[var(--text-heading)]">
                      {formatInrFromPaise(course.pricePaise)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={course.status === 'published' ? 'success' : 'neutral'} className="capitalize">
                        {course.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link href={`/admin/courses/${course.id}`}>
                        <Button variant="secondary" size="sm">
                          Edit
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
