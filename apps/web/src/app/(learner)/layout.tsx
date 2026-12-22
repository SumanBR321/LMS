import { RequireSession } from '@/components/auth/RequireSession';

export default function LearnerLayout({ children }: { children: React.ReactNode }) {
  return <RequireSession>{children}</RequireSession>;
}
