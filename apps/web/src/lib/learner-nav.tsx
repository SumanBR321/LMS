import {
  LayoutDashboard,
  BookOpen,
  Radio,
  ClipboardList,
  ListChecks,
  TrendingUp,
  Award,
  FolderOpen,
  Receipt,
  User,
  Settings,
} from 'lucide-react';
import type { NavItem } from '@/components/layout/DashboardShell';

export const LEARNER_NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
  { href: '/my-courses', label: 'My Courses', icon: <BookOpen className="h-5 w-5" /> },
  { href: '/live-sessions', label: 'Live Sessions', icon: <Radio className="h-5 w-5" /> },
  { href: '/assignments', label: 'Assignments', icon: <ClipboardList className="h-5 w-5" /> },
  { href: '/assessments', label: 'Assessments', icon: <ListChecks className="h-5 w-5" /> },
  { href: '/progress', label: 'Progress', icon: <TrendingUp className="h-5 w-5" /> },
  { href: '/certificates', label: 'Certificates', icon: <Award className="h-5 w-5" /> },
  { href: '/resources', label: 'Resources', icon: <FolderOpen className="h-5 w-5" /> },
  { href: '/orders', label: 'Orders', icon: <Receipt className="h-5 w-5" /> },
  { href: '/profile', label: 'Profile', icon: <User className="h-5 w-5" /> },
  { href: '/settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
];
