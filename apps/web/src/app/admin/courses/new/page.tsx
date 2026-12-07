import { DashboardShell } from '@/components/layout/DashboardShell';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { CourseEditorClient } from '@/components/admin/CourseEditorClient';

export default function AdminNewCoursePage() {
  return (
    <DashboardShell
      title="New Course"
      navItems={ADMIN_NAV_ITEMS}
      userName="Platform Admin"
      userRole="admin"
    >
      <CourseEditorClient isNew />
    </DashboardShell>
  );
}
