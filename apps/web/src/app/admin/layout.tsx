import { RequireSession } from '@/components/auth/RequireSession';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <RequireSession role="admin">{children}</RequireSession>;
}
