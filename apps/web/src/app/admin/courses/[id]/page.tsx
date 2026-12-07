import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { CourseEditorClient } from '@/components/admin/CourseEditorClient';
import { ADMIN_COURSES } from '@/lib/mock-admin';

async function AdminCourseLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const course = ADMIN_COURSES.find((c) => c.id === id);
  if (!course) notFound();

  return (
    <CourseEditorClient
      initialTitle={course.title}
      initialSlug={course.slug}
      initialCategory={course.category}
      initialPriceInr={String(Math.round(course.pricePaise / 100))}
    />
  );
}

export default function AdminEditCoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <DashboardShell
      title="Edit Course"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-[var(--slate-200)]" />}>
        <AdminCourseLoader params={params} />
      </Suspense>
    </DashboardShell>
  );
}
