'use client';

import * as React from 'react';
import Link from 'next/link';
import { BookOpen, Plus, Search } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';
import { CourseStatusBadge } from '@/components/admin/CourseStatusBadge';
import { LoadState } from '@/components/learner/LoadState';
import type { AdminCoursePage } from '@/lib/admin-api';
import { formatPrice } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';

export default function AdminCoursesPage() {
  const [query, setQuery] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [page, setPage] = React.useState(1);

  // Search once typing pauses, not on every key.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set('q', search);
  if (status) params.set('status', status);
  const { data, error, reload } = useApi<AdminCoursePage>(`/admin/courses?${params}`);
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <DashboardShell
      title="Courses"
      navItems={ADMIN_NAV_ITEMS}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Course Management</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Create, edit, publish or archive courses. Changes reach the website within five minutes.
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
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
          >
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </Card>

        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : data.courses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
            title={search || status ? 'No courses match' : 'No courses yet'}
            description={
              search || status
                ? 'Try a different search or status.'
                : 'Create your first course to get started.'
            }
          />
        ) : (
          <Card flush className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Course</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3 text-right">Learners</th>
                    <th className="px-5 py-3 text-right">Price</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.courses.map((course) => (
                    <tr key={course.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3.5 font-semibold text-[var(--text-heading)]">
                        {course.title}
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)]">{course.categoryName ?? 'None'}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[var(--text-heading)]">
                        {course.learnerCount}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium tabular-nums text-[var(--text-heading)]">
                        {formatPrice(course.pricePaise)}
                      </td>
                      <td className="px-5 py-3.5">
                        <CourseStatusBadge status={course.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link href={`/admin/courses/${course.id}`} aria-label={`Edit ${course.title}`}>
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
        )}

        {data && pageCount > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-4 text-sm">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span className="tabular-nums text-[var(--text-secondary)]">
              Page {page} of {pageCount}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </nav>
        )}
      </div>
    </DashboardShell>
  );
}
