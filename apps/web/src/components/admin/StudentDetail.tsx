'use client';

import * as React from 'react';
import { formatIstDateTime } from '@jaskron/shared';
import { DataTable } from '@/components/admin/ListView';
import {
  enrollmentColumns,
  EnrollmentDialog,
  GrantDialog,
  type EnrollmentAction,
} from '@/components/admin/EnrollmentTable';
import { orderColumns } from '@/components/admin/OrderTable';
import { BackLink, NotFoundState, Notice } from '@/components/admin/PageHeader';
import { ReasonDialog } from '@/components/admin/ReasonDialog';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Feedback';
import {
  adminErrorMessage,
  sendPasswordReset,
  setStudentStatus,
  type AdminStudent,
} from '@/lib/admin-api';
import { ApiError } from '@/lib/api-client';
import { auditAction, auditDetails } from '@/lib/audit-format';
import { formatDate } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';

type Dialog = 'status' | 'password' | 'grant' | EnrollmentAction | null;

function Section({
  title,
  action,
  empty,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  /** Shown instead of the content when there is nothing yet. */
  empty: string | false;
  children: React.ReactNode;
}) {
  return (
    <Card flush className="overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4">
        <h3 className="text-base font-semibold text-[var(--text-heading)]">{title}</h3>
        {action}
      </div>
      {empty ? <p className="px-5 py-4 text-sm text-[var(--text-secondary)]">{empty}</p> : children}
    </Card>
  );
}

export function StudentDetail({ id }: { id: string }) {
  const { data, error, reload } = useApi<AdminStudent>(`/admin/students/${id}`);
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);

  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return <NotFoundState title="Student not found" href="/admin/students" back="Back to students" />;
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { student, enrollments, orders, history } = data;
  const suspended = student.status === 'suspended';
  const open = (next: Dialog) => {
    setNotice(null);
    setProblem(null);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const done = (message: string) => {
    setDialog(null);
    setNotice(message);
    reload();
  };

  const sendReset = async () => {
    setSending(true);
    try {
      await sendPasswordReset(id);
      done(`We are emailing ${student.email} a link to set a new password.`);
    } catch (err) {
      setProblem(adminErrorMessage(err));
      close();
    } finally {
      setSending(false);
    }
  };

  const facts: [string, string][] = [
    ['Email', `${student.email}${student.emailVerifiedAt ? '' : ' (not verified)'}`],
    ['Phone', student.phone ?? 'Not given'],
    ['Registered', formatDate(student.createdAt)],
    ['Last login', student.lastLoginAt ? formatIstDateTime(student.lastLoginAt) : 'Never'],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <BackLink href="/admin/students">Back to students</BackLink>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">{student.fullName}</h2>
            <StatusBadge kind="student" status={student.status} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!suspended && (
            <Button variant="secondary" size="md" onClick={() => open('password')}>
              Send password reset
            </Button>
          )}
          <Button
            variant={suspended ? 'primary' : 'destructive'}
            size="md"
            onClick={() => open('status')}
          >
            {suspended ? 'Activate account' : 'Suspend account'}
          </Button>
        </div>
      </div>

      {problem && <FormAlert message={problem} className="" />}
      {notice && <Notice>{notice}</Notice>}
      {student.deletionRequestedAt && (
        <p
          role="status"
          className="rounded-[var(--radius-md)] border border-[#FDE68A] bg-[#FEF9C3] px-4 py-2.5 text-sm text-[#854D0E]"
        >
          Asked on {formatDate(student.deletionRequestedAt)} for this account to be deleted.
          {suspended
            ? ' It is suspended, so nobody can log in to it.'
            : ' Suspend it to close it for now. Their details stay stored until they are erased.'}
        </p>
      )}

      <Card compact>
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
              <dd className="mt-0.5 break-words text-sm font-medium text-[var(--text-heading)]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Section
        title="Courses"
        empty={enrollments.length === 0 && 'This student has not joined a course yet.'}
        action={
          <Button variant="secondary" size="sm" onClick={() => open('grant')}>
            Give access
          </Button>
        }
      >
        <DataTable columns={enrollmentColumns(open, { withLearner: false })} rows={enrollments} />
      </Section>

      <Section title="Payments" empty={orders.length === 0 && 'No orders yet.'}>
        <DataTable columns={orderColumns({ withLearner: false, withIds: true })} rows={orders} />
      </Section>

      <Section
        title="Changes by administrators"
        empty={history.length === 0 && 'No administrator has changed this account.'}
      >
        <ul className="divide-y divide-[var(--border-subtle)]">
          {history.map((entry) => (
            <li key={entry.id} className="px-5 py-3 text-sm">
              <p className="font-medium text-[var(--text-heading)]">
                {auditAction(entry.action)}
                {entry.courseTitle && `: ${entry.courseTitle}`}
              </p>
              {auditDetails(entry.metadata).map((line) => (
                <p key={line} className="break-words text-[var(--text-body)]">
                  {line}
                </p>
              ))}
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {entry.actorName ?? 'Deleted administrator'}, {formatIstDateTime(entry.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      {dialog === 'status' && (
        <ReasonDialog
          title={suspended ? 'Activate this account?' : 'Suspend this account?'}
          description={
            suspended
              ? `${student.fullName} will be able to log in again and open their courses.`
              : `${student.fullName} will be logged out on every device and cannot log in or open courses until you activate the account.`
          }
          confirmLabel={suspended ? 'Activate' : 'Suspend'}
          destructive={!suspended}
          onClose={close}
          onConfirm={async (reason) => {
            await setStudentStatus(id, suspended ? 'active' : 'suspended', reason);
            done(suspended ? 'The account is active again.' : 'The account is suspended.');
          }}
        />
      )}
      {dialog === 'password' && (
        <ConfirmDialog
          open
          title="Send a password reset email?"
          description={`We will email ${student.email} a link to set a new password. It works once, for 30 minutes. You will not see the link or the password.`}
          confirmLabel="Send email"
          loading={sending}
          onCancel={close}
          onConfirm={() => void sendReset()}
        />
      )}
      {dialog === 'grant' && <GrantDialog learner={student} onClose={close} onDone={done} />}
      {dialog && typeof dialog === 'object' && (
        <EnrollmentDialog action={dialog} onClose={close} onDone={done} />
      )}
    </div>
  );
}
