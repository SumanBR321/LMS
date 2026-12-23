import {
  LayoutDashboard,
  BookOpen,
  Layers,
  Tag,
  FolderOpen,
  Users,
  GraduationCap,
  CreditCard,
  BarChart3,
  Award,
  Bell,
  Mail,
  ShieldAlert,
  Settings,
} from 'lucide-react';
import type { NavItem } from '@/components/layout/DashboardShell';

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
  { href: '/admin/courses', label: 'Courses', icon: <BookOpen className="h-5 w-5" /> },
  { href: '/admin/bundles', label: 'Bundles', icon: <Layers className="h-5 w-5" /> },
  { href: '/admin/pricing', label: 'Coupons', icon: <Tag className="h-5 w-5" /> },
  { href: '/admin/library', label: 'Content Library', icon: <FolderOpen className="h-5 w-5" /> },
  { href: '/admin/students', label: 'Students', icon: <Users className="h-5 w-5" /> },
  { href: '/admin/enrollments', label: 'Enrollments', icon: <GraduationCap className="h-5 w-5" /> },
  { href: '/admin/payments', label: 'Payments', icon: <CreditCard className="h-5 w-5" /> },
  { href: '/admin/reports', label: 'Reports', icon: <BarChart3 className="h-5 w-5" /> },
  { href: '/admin/certificates', label: 'Certificates', icon: <Award className="h-5 w-5" /> },
  { href: '/admin/notifications', label: 'Announcements', icon: <Bell className="h-5 w-5" /> },
  { href: '/admin/messages', label: 'Messages', icon: <Mail className="h-5 w-5" /> },
  { href: '/admin/audit-log', label: 'Audit Log', icon: <ShieldAlert className="h-5 w-5" /> },
  { href: '/admin/settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
];
