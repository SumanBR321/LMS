import { AuthLayout } from '@/components/layout/AuthLayout';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { RequireSession } from '@/components/auth/RequireSession';

export default function ChangePasswordPage() {
  return (
    <RequireSession allowPasswordChange>
      <AuthLayout>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Change your password</h2>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          If you were given a temporary password, replace it here before you continue.
        </p>
        <ChangePasswordForm />
      </AuthLayout>
    </RequireSession>
  );
}
