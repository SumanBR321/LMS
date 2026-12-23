'use client';

import * as React from 'react';
import { BackLink, NotFoundState, Notice } from '@/components/admin/PageHeader';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  saveAssignment,
  type AdminAssignment,
  type AssignmentInput,
} from '@/lib/admin-api';
import { ApiError } from '@/lib/api-client';
import { useApi } from '@/lib/use-api';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

const toForm = (a: AssignmentInput | null) => ({
  instructions: a?.instructions ?? '',
  maxScore: String(a?.maxScore ?? 100),
  passingScore: String(a?.passingScore ?? 50),
  dueDays: a?.dueDays?.toString() ?? '',
});

export function AssignmentEditor({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { data, error, reload } = useApi<AdminAssignment>(`/admin/lessons/${lessonId}/assignment`);
  const back = `/admin/courses/${courseId}`;
  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return <NotFoundState title="Assignment not found" href={back} back="Back to the course" />;
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return <EditorContent key={lessonId} data={data} back={back} />;
}

function EditorContent({ data: { lesson, assignment }, back }: { data: AdminAssignment; back: string }) {
  const [saved, setSaved] = React.useState(() => toForm(assignment));
  const [form, setForm] = React.useState(saved);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDone(false);
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    },
  });
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await saveAssignment(lesson.id, {
        instructions: form.instructions,
        maxScore: Number(form.maxScore),
        passingScore: Number(form.passingScore),
        dueDays: form.dueDays ? Number(form.dueDays) : null,
      });
      setSaved(form);
      setDone(true);
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="max-w-[720px] space-y-6">
      <div className="space-y-1">
        <BackLink href={back}>Back to the course</BackLink>
        <h2 className="text-2xl font-semibold text-[var(--text-heading)]">{lesson.title}</h2>
        <p className="text-sm text-[var(--text-secondary)]">{lesson.courseTitle}</p>
      </div>
      {error && <FormAlert message={error} className="" />}
      {done && <Notice>The assignment is saved. Students see it at once.</Notice>}
      <Card className="space-y-5">
        <Textarea
          label="Task"
          required
          rows={12}
          minLength={10}
          maxLength={20000}
          {...bind('instructions')}
          helperText="What students have to do, and how you grade it. Shown exactly as typed."
        />
        <div className="grid items-start gap-4 sm:grid-cols-3">
          <Input label="Highest score" type="number" required min={1} max={1000} {...bind('maxScore')} />
          <Input
            label="Score to pass"
            type="number"
            required
            min={1}
            max={Number(form.maxScore) || 1000}
            {...bind('passingScore')}
          />
          <Input
            label="Days to finish"
            type="number"
            min={1}
            max={3650}
            {...bind('dueDays')}
            helperText="Counted from joining the course. Leave empty for no due date."
          />
        </div>
        <Button type="submit" variant="primary" size="md" loading={busy} disabled={!dirty}>
          Save assignment
        </Button>
      </Card>
    </form>
  );
}
