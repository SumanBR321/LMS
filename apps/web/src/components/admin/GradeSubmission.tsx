'use client';

import * as React from 'react';
import Link from 'next/link';
import { formatIstDateTime } from '@jaskron/shared';
import { BackLink, NotFoundState, Notice } from '@/components/admin/PageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { adminErrorMessage, gradeSubmission, type AdminSubmission } from '@/lib/admin-api';
import { ApiError } from '@/lib/api-client';
import { useApi } from '@/lib/use-api';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

const LONG_TEXT = 'mt-2 text-sm leading-6 whitespace-pre-line break-words text-[var(--text-body)]';

/** One student's work next to the form that grades it. */
export function GradeSubmission({ id }: { id: string }) {
  const { data, error, reload } = useApi<{ submission: AdminSubmission }>(`/admin/submissions/${id}`);
  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return (
      <NotFoundState title="Submission not found" href="/admin/assignments" back="Back to assignments" />
    );
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;
  const { submission: s } = data;
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <BackLink href="/admin/assignments">Back to assignments</BackLink>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">{s.title}</h2>
          <StatusBadge kind="submission" status={s.status} />
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          <Link href={`/admin/students/${s.learner.id}`} className="font-medium hover:underline">
            {s.learner.fullName}
          </Link>
          , {s.courseTitle}. Handed in {formatIstDateTime(s.submittedAt)}
          {s.late && ', late'}.
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <h3 className="text-base font-semibold text-[var(--text-heading)]">Answer</h3>
            <p className={LONG_TEXT}>{s.text}</p>
          </Card>
          <Card>
            <details>
              <summary className="cursor-pointer text-base font-semibold text-[var(--text-heading)]">
                Task
              </summary>
              <p className={LONG_TEXT}>{s.instructions}</p>
            </details>
          </Card>
          {s.earlier.length > 0 && (
            <Card>
              <h3 className="text-base font-semibold text-[var(--text-heading)]">Earlier tries</h3>
              <ul className="mt-2 divide-y divide-[var(--border-subtle)]">
                {s.earlier.map((e) => (
                  <li key={e.id} className="py-3 text-sm">
                    <Link
                      href={`/admin/assignments/${e.id}`}
                      className="font-medium text-[var(--text-link)] hover:underline"
                    >
                      {formatIstDateTime(e.submittedAt)}
                    </Link>
                    {e.score !== null && `, ${e.score} points`}
                    {e.feedback && <p className={LONG_TEXT}>{e.feedback}</p>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <GradeForm key={s.id} submission={s} onSaved={reload} />
        </div>
      </div>
    </div>
  );
}

function GradeForm({ submission: s, onSaved }: { submission: AdminSubmission; onSaved: () => void }) {
  const [saved, setSaved] = React.useState({
    score: s.score?.toString() ?? '',
    feedback: s.feedback ?? '',
  });
  const [form, setForm] = React.useState(saved);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const dirty = form.score !== saved.score || form.feedback !== saved.feedback;
  useUnsavedWarning(dirty);

  const change = (next: Partial<typeof form>) => {
    setDone(false);
    setForm((prev) => ({ ...prev, ...next }));
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await gradeSubmission(s.id, { score: Number(form.score), feedback: form.feedback || null });
      setSaved(form);
      setDone(true);
      onSaved();
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <h3 className="text-base font-semibold text-[var(--text-heading)]">Grade</h3>
        <Input
          label={`Score (0 to ${s.maxScore})`}
          type="number"
          required
          min={0}
          max={s.maxScore}
          value={form.score}
          onChange={(e) => change({ score: e.target.value })}
          helperText={`${s.passingScore} or more passes and completes the lesson.`}
        />
        <Textarea
          label="Feedback"
          rows={8}
          maxLength={5000}
          value={form.feedback}
          onChange={(e) => change({ feedback: e.target.value })}
          helperText="The student sees this."
        />
        {error && <FormAlert message={error} className="" />}
        {done && <Notice>Saved. The student has been told.</Notice>}
        <Button type="submit" variant="primary" size="md" loading={busy} disabled={!dirty}>
          {s.gradedAt ? 'Change grade' : 'Save grade'}
        </Button>
      </form>
    </Card>
  );
}
