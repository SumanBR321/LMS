'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Column } from '@/components/admin/ListView';
import { ReasonDialog } from '@/components/admin/ReasonDialog';
import { Picked, SearchPicker } from '@/components/admin/SearchPicker';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  changeEnrollment,
  grantAccess,
  type AdminCourseRow,
  type AdminEnrollment,
  type AdminStudentRow,
  type Learner,
} from '@/lib/admin-api';
import { formatDate, formatPrice } from '@/lib/catalog-format';

export type EnrollmentAction = { kind: 'revoke' | 'restore' | 'end'; enrollment: AdminEnrollment };

export const SOURCES: Record<AdminEnrollment['source'], string> = {
  purchase: 'Purchase',
  bundle: 'Bundle',
  admin_grant: 'Given by admin',
  free: 'Free course',
};

/** A day in India as the date field shows it. */
const toDateField = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(iso))
    : '';
/** Access lasts until the end of the chosen day in India. */
const fromDateField = (day: string) => (day ? `${day}T23:59:59+05:30` : null);

export function enrollmentColumns(
  onAction: (action: EnrollmentAction) => void,
  { withLearner }: { withLearner: boolean },
): Column<AdminEnrollment>[] {
  const learner: Column<AdminEnrollment> = {
    header: 'Student',
    cell: (e) => (
      <Link href={`/admin/students/${e.learner.id}`} className="group block">
        <span className="block font-semibold text-[var(--text-heading)] group-hover:underline">
          {e.learner.fullName}
        </span>
        <span className="block text-xs text-[var(--text-muted)]">{e.learner.email}</span>
      </Link>
    ),
  };
  return [
    ...(withLearner ? [learner] : []),
    {
      header: 'Course',
      cell: (e) => (
        <>
          <span className="block text-[var(--text-heading)]">{e.course.title}</span>
          <span className="block text-xs text-[var(--text-muted)]">
            {SOURCES[e.source]}, {formatDate(e.enrolledAt)}
          </span>
        </>
      ),
    },
    { header: 'Progress', right: true, cell: (e) => `${e.progressPct}%` },
    {
      header: 'Status',
      nowrap: true,
      cell: (e) => (
        <>
          <StatusBadge kind="enrollment" status={e.status} />
          {e.expiresAt && e.status !== 'revoked' && (
            <span className="mt-1 block text-xs">
              {e.status === 'expired' ? 'Ended' : 'Until'} {formatDate(e.expiresAt)}
            </span>
          )}
        </>
      ),
    },
    {
      header: 'Access',
      right: true,
      cell: (enrollment) => {
        const about = `${enrollment.course.title} for ${enrollment.learner.fullName}`;
        const open = enrollment.status === 'active' || enrollment.status === 'completed';
        return (
          <span className="inline-flex flex-col gap-2 whitespace-nowrap xl:flex-row">
            {open ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Change end date of ${about}`}
                  onClick={() => onAction({ kind: 'end', enrollment })}
                >
                  End date
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Remove ${about}`}
                  onClick={() => onAction({ kind: 'revoke', enrollment })}
                >
                  Remove
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Restore ${about}`}
                onClick={() => onAction({ kind: 'restore', enrollment })}
              >
                Restore
              </Button>
            )}
          </span>
        );
      },
    },
  ];
}

function EndDate({ value, onChange }: { value: string; onChange: (day: string) => void }) {
  return (
    <Input
      label="Last day of access"
      type="date"
      min={toDateField(new Date().toISOString())}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      helperText="Leave empty for lifetime access."
    />
  );
}

export function EnrollmentDialog({
  action: { kind, enrollment },
  onDone,
  onClose,
}: {
  action: EnrollmentAction;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const [day, setDay] = React.useState(kind === 'end' ? toDateField(enrollment.expiresAt) : '');
  const who = enrollment.learner.fullName;
  const course = enrollment.course.title;

  if (kind === 'revoke') {
    return (
      <ReasonDialog
        title="Remove access?"
        description={`${who} will not be able to open "${course}". Their progress is kept, and you can restore access later. This does not refund a payment.`}
        confirmLabel="Remove access"
        destructive
        onClose={onClose}
        onConfirm={async (reason) => {
          await changeEnrollment(enrollment.id, { status: 'revoked', reason });
          onDone(`${who} can no longer open "${course}".`);
        }}
      />
    );
  }
  return (
    <ReasonDialog
      title={kind === 'end' ? 'Change end date' : 'Restore access?'}
      description={
        kind === 'end'
          ? `Choose how long ${who} can open "${course}".`
          : `${who} will be able to open "${course}" again.`
      }
      confirmLabel={kind === 'end' ? 'Save end date' : 'Restore access'}
      onClose={onClose}
      onConfirm={async (reason) => {
        const expiresAt = fromDateField(day);
        await changeEnrollment(enrollment.id, { status: 'active', expiresAt, reason });
        onDone(
          `${who} can open "${course}" ${expiresAt ? `until ${formatDate(expiresAt)}` : 'for as long as they like'}.`,
        );
      }}
    >
      <EndDate value={day} onChange={setDay} />
    </ReasonDialog>
  );
}

/** Gives a learner a course without payment. */
export function GrantDialog({
  learner: fixedLearner,
  onDone,
  onClose,
}: {
  learner?: Learner;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const [learner, setLearner] = React.useState<Learner | null>(fixedLearner ?? null);
  const [course, setCourse] = React.useState<AdminCourseRow | null>(null);
  const [day, setDay] = React.useState('');

  return (
    <ReasonDialog
      title="Give access"
      description={`The course opens for ${learner?.fullName ?? 'the student'} at once, without payment.`}
      confirmLabel="Give access"
      ready={learner !== null && course !== null}
      onClose={onClose}
      onConfirm={async (reason) => {
        if (!learner || !course) return;
        await grantAccess({
          userId: learner.id,
          courseId: course.id,
          expiresAt: fromDateField(day),
          reason,
        });
        onDone(`${learner.fullName} can now open "${course.title}".`);
      }}
    >
      {!fixedLearner &&
        (learner ? (
          <Picked removeLabel="Choose another student" onRemove={() => setLearner(null)}>
            {learner.fullName} ({learner.email})
          </Picked>
        ) : (
          <SearchPicker<AdminStudentRow>
            label="Student"
            path="/admin/students"
            listKey="students"
            name={(s) => s.fullName}
            detail={(s) => s.email}
            onPick={setLearner}
          />
        ))}
      {course ? (
        <Picked removeLabel="Choose another course" onRemove={() => setCourse(null)}>
          {course.title}
        </Picked>
      ) : (
        <SearchPicker<AdminCourseRow>
          label="Course"
          helperText="Only published courses can be given."
          path="/admin/courses"
          status="published"
          listKey="courses"
          name={(c) => c.title}
          detail={(c) => formatPrice(c.pricePaise)}
          onPick={setCourse}
        />
      )}
      <EndDate value={day} onChange={setDay} />
    </ReasonDialog>
  );
}
