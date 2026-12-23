'use client';

import { CreateByTitle } from '@/components/admin/CreateByTitle';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { createCourse } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';

export default function AdminNewCoursePage() {
  return (
    <DashboardShell title="New Course" navItems={ADMIN_NAV_ITEMS}>
      <CreateByTitle
        noun="course"
        listHref="/admin/courses"
        placeholder="e.g. Cybersecurity & Ethical Hacking"
        create={createCourse}
      />
    </DashboardShell>
  );
}
