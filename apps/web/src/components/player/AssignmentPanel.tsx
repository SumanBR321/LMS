'use client';

import * as React from 'react';
import { formatIstDateTime } from '@jaskron/shared';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { usePlayer } from '@/components/player/CoursePlayer';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Feedback';
import { Textarea } from '@/components/ui/Field';
import { authErrorMessage } from '@/lib/auth-api';
import {
  saveDraft,
  submitAssignment,
  type MyAssignment,
  type MySubmission,
} from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

export const ASSIGNMENT_STATUS: Record<MyAssignment['status'], [BadgeVariant, string]> = {
  open: ['info', 'To do'],
  waiting: ['warning', 'Waiting for grading'],
  passed: ['success', 'Passed'],
  returned: ['danger', 'Not passed yet'],
};

/** An assignment inside its lesson: the task, the learner's text and the feedback. */
export function AssignmentPanel({ lessonId }: { lessonId: string }) {
  const { data, error, reload, mutate } = useApi<{ assignment: MyAssignment }>(
    `/lessons/${lessonId}/assignment`,
  );
  const { course, markComplete } = usePlayer();
  const completed = course.modules.some((m) =>
    m.lessons.some((l) => l.id === lessonId && l.completed),
  );
  const passed = data?.assignment.status === 'passed';
  React.useEffect(() => {
    // Usually done while grading. This catches up if that was interrupted.
    if (passed && !completed) void markComplete(lessonId).catch(() => undefined);
  }, [passed, completed, lessonId, markComplete]);

  if (!data) return <LoadState error={error} onRetry={reload} />;
  const { assignment } = data;
  const [variant, label] = ASSIGNMENT_STATUS[assignment.status];
  const writing = assignment.status === 'open' || assignment.status === 'returned';
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold text-[var(--text-heading)]">Assignment</h2>
          <Badge variant={variant}>{label}</Badge>
        </div>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {assignment.passingScore} of {assignment.maxScore} points to pass.
          {assignment.dueAt && writing && ` Due ${formatIstDateTime(assignment.dueAt)}.`}
        </p>
        <p className="mt-4 max-w-[70ch] text-base leading-7 whitespace-pre-line break-words text-[var(--text-body)]">
          {assignment.instructions}
        </p>
      </Card>

      {writing && (
        <Editor
          // A new text box after handing in, so the old draft does not come back.
          key={assignment.submissions.length}
          lessonId={lessonId}
          initial={assignment.draft ?? assignment.submissions[0]?.text ?? ''}
          again={assignment.status === 'returned'}
          onSubmitted={(next) => mutate(() => ({ assignment: next }))}
        />
      )}

      {assignment.submissions.map((s) => (
        <SubmissionCard key={s.id} submission={s} />
      ))}
    </>
  );
}

function Editor({
  lessonId,
  initial,
  again,
  onSubmitted,
}: {
  lessonId: string;
  initial: string;
  again: boolean;
  onSubmitted: (assignment: MyAssignment) => void;
}) {
  const [text, setText] = React.useState(initial);
  const [saved, setSaved] = React.useState(initial);
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState<'draft' | 'submit' | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  useUnsavedWarning(text !== saved);

  const run = async (kind: 'draft' | 'submit', action: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(null);
      setConfirming(false);
    }
  };

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setConfirming(true);
        }}
        className="space-y-4"
      >
        <Textarea
          label={again ? 'Your improved answer' : 'Your answer'}
          required
          minLength={10}
          maxLength={20000}
          rows={12}
          value={text}
          onChange={(e) => {
            setNotice(null);
            setText(e.target.value);
          }}
          helperText="Plain text. You can paste links to files or code you have shared elsewhere."
        />
        {error && <FormAlert message={error} className="" />}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" size="md" disabled={busy !== null}>
            Hand in
          </Button>
          <Button
            variant="secondary"
            size="md"
            loading={busy === 'draft'}
            disabled={busy !== null || text === saved}
            onClick={() =>
              void run('draft', async () => {
                await saveDraft(lessonId, text);
                setSaved(text);
                setNotice('Draft saved. Only you can see it.');
              })
            }
          >
            Save draft
          </Button>
          <span role="status" className="text-sm text-[var(--text-secondary)]">
            {notice}
          </span>
        </div>
      </form>
      <ConfirmDialog
        open={confirming}
        title="Hand in your work?"
        description="You cannot change it while it is being graded. If you do not pass, you can improve it and hand it in again."
        confirmLabel="Hand in"
        loading={busy === 'submit'}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          void run('submit', async () => {
            const next = await submitAssignment(lessonId, text);
            setSaved(text);
            onSubmitted(next);
          })
        }
      />
    </Card>
  );
}

function SubmissionCard({ submission: s }: { submission: MySubmission }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-[var(--text-heading)]">
          {s.gradedAt ? `${s.score} of ${s.maxScore} points` : 'Waiting for grading'}
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Handed in {formatIstDateTime(s.submittedAt)}
          {s.late && ', late'}
        </p>
      </div>
      {s.feedback && (
        <div className="mt-4 border-l-[3px] border-[var(--orange-600)] pl-4">
          <p className="text-sm font-semibold text-[var(--text-heading)]">Feedback</p>
          <p className="mt-1 text-sm leading-6 whitespace-pre-line break-words text-[var(--text-body)]">
            {s.feedback}
          </p>
        </div>
      )}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium text-[var(--text-link)]">Your answer</summary>
        <p className="mt-2 leading-6 whitespace-pre-line break-words text-[var(--text-body)]">{s.text}</p>
      </details>
    </Card>
  );
}
