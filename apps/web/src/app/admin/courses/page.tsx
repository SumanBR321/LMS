'use client';

import * as React from 'react';
import Link from 'next/link';
import { BookOpen, Plus } from 'lucide-react';
import { CategoriesDialog } from '@/components/admin/CategoriesDialog';
import { ListView, type Column } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge, statusOptions } from '@/components/admin/StatusBadge';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import type { AdminCourseRow } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { formatPrice } from '@/lib/catalog-format';
import { useList } from '@/lib/use-list';

const columns: Column<AdminCourseRow>[] = [
  {
    header: 'Course',
    cell: (c) => <span className="font-semibold text-[var(--text-heading)]">{c.title}</span>,
  },
  { header: 'Category', cell: (c) => c.categoryName ?? 'None' },
  { header: 'Learners', right: true, cell: (c) => c.learnerCount },
  { header: 'Price', right: true, cell: (c) => formatPrice(c.pricePaise) },
  { header: 'Status', cell: (c) => <StatusBadge kind="course" status={c.status} /> },
  {
    header: 'Actions',
    right: true,
    cell: (c) => (
      <Link href={`/admin/courses/${c.id}`} aria-label={`Edit ${c.title}`}>
        <Button variant="secondary" size="sm">
          Edit
        </Button>
      </Link>
    ),
  },
];

export default function AdminCoursesPage() {
  const list = useList<AdminCourseRow>('/admin/courses', 'courses');
  const [showCategories, setShowCategories] = React.useState(false);
  return (
    <DashboardShell title="Courses" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Course Management"
          description="Create, edit, publish or archive courses. Changes reach the website within five minutes."
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="md" onClick={() => setShowCategories(true)}>
                Categories
              </Button>
              <Link href="/admin/courses/new">
                <Button variant="primary" size="md" leadingIcon={<Plus className="h-4 w-4" />}>
                  Create Course
                </Button>
              </Link>
            </div>
          }
        />
        <ListView
          list={list}
          columns={columns}
          search="Search courses"
          filters={[{ name: 'status', label: 'Filter by status', options: statusOptions('course') }]}
          empty={{
            icon: <BookOpen className="h-8 w-8" aria-hidden="true" />,
            title: 'No courses yet',
            description: 'Create your first course to get started.',
          }}
        />
      </div>
      {showCategories && (
        <CategoriesDialog
          onClose={() => {
            setShowCategories(false);
            list.reload();
          }}
        />
      )}
    </DashboardShell>
  );
}
