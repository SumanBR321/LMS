'use client';

import * as React from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Feedback';
import { authErrorMessage } from '@/lib/auth-api';
import { plural } from '@/lib/catalog-format';
import {
  fetchAttempt,
  saveAnswers,
  startQuiz,
  submitQuiz,
  type FinishedAttempt,
  type OpenAttempt,
  type QuizAttempt,
  type QuizOverview,
} from '@/lib/learning-api';
import { useApi } from '@/lib/use-api';

/** A quiz inside its lesson: what to expect, the questions, then the result. */
export function QuizPanel({ lessonId, onPassed }: { lessonId: string; onPassed: () => Promise<void> }) {
  const { data, error, reload } = useApi<{ overview: QuizOverview }>(`/lessons/${lessonId}/quiz`);
  const [attempt, setAttempt] = React.useState<QuizAttempt | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const open = async (load: () => Promise<QuizAttempt>) => {
    setBusy(true);
    setProblem(null);
    try {
      setAttempt(await load());
    } catch (err) {
      setProblem(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (attempt && !attempt.finished) {
    return (
      <Runner
        key={attempt.id}
        attempt={attempt}
        onFinished={(result) => {
          setAttempt(result);
          reload();
          // The server has already completed the lesson. This updates the page around it.
          if (result.passed) void onPassed().catch(() => undefined);
        }}
      />
    );
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { overview } = data;
  const canStart = overview.inProgress || overview.attemptsLeft !== 0;
  return (
    <>
      {attempt && <Result attempt={attempt} />}
      <Card className="space-y-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold text-[var(--text-heading)]">Quiz</h2>
            {overview.passed && <Badge variant="success">Passed</Badge>}
          </div>
          <ul className="mt-2 space-y-1 text-sm text-[var(--text-secondary)]">
            <li>
              {plural(overview.questionCount, 'question')}, {overview.passingPct}% to pass
            </li>
            <li>
              {overview.durationMin
                ? `${plural(overview.durationMin, 'minute')} for each attempt. The time keeps running if you leave.`
                : 'No time limit'}
            </li>
            <li>
              {overview.attemptsLeft === null
                ? 'You can try as often as you like'
                : `${overview.attemptsLeft} of ${plural(overview.maxAttempts!, 'attempt')} left`}
            </li>
          </ul>
        </div>
        {problem && <FormAlert message={problem} className="" />}
        {canStart ? (
          <Button
            variant={overview.passed ? 'secondary' : 'primary'}
            size="md"
            loading={busy}
            onClick={() => void open(() => startQuiz(lessonId))}
          >
            {overview.inProgress ? 'Continue quiz' : overview.attempts.length > 0 ? 'Try again' : 'Start quiz'}
          </Button>
        ) : (
          !overview.passed && (
            <p className="text-sm text-[var(--text-body)]">
              You have used all your attempts. Contact support if you need another one.
            </p>
          )
        )}
        {overview.attempts.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-heading)]">Your attempts</h3>
            <ul className="mt-2 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
              {overview.attempts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                  <span>
                    <span className="font-semibold tabular-nums text-[var(--text-heading)]">
                      {a.scorePct}%
                    </span>{' '}
                    <span className="text-[var(--text-secondary)]">
                      {a.passed ? 'Passed' : 'Not passed'}, {formatIstDateTime(a.submittedAt)}
                    </span>
                  </span>
                  {attempt?.id !== a.id && (
                    <Button
                      variant="link"
                      size="sm"
                      className="text-sm"
                      disabled={busy}
                      aria-label={`Review the attempt of ${formatIstDateTime(a.submittedAt)}`}
                      onClick={() => void open(() => fetchAttempt(a.id))}
                    >
                      Review
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </>
  );
}

function useCountdown(secondsLeft: number | null, onEnd: () => void) {
  const [left, setLeft] = React.useState(secondsLeft);
  const end = React.useRef(onEnd);
  React.useEffect(() => {
    end.current = onEnd;
  });
  React.useEffect(() => {
    if (secondsLeft === null) return;
    // Counts from the clock, because browsers slow timers down in background tabs.
    const endsAt = Date.now() + secondsLeft * 1000;
    const timer = window.setInterval(() => {
      const now = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setLeft(now);
      if (now === 0) {
        window.clearInterval(timer);
        end.current();
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);
  return left;
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function Runner({
  attempt,
  onFinished,
}: {
  attempt: OpenAttempt;
  onFinished: (result: FinishedAttempt) => void;
}) {
  const [answers, setAnswers] = React.useState(attempt.answers);
  const [index, setIndex] = React.useState(0);
  const [confirming, setConfirming] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const saveTimer = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  const { questions } = attempt;
  const question = questions[index];
  const open = answers.filter((a) => a === null).length;

  const submit = async () => {
    window.clearTimeout(saveTimer.current);
    setSending(true);
    setError(null);
    try {
      const result = await submitQuiz(attempt.id, answers);
      if (result.finished) onFinished(result);
    } catch (err) {
      setError(authErrorMessage(err));
      setSending(false);
      setConfirming(false);
    }
  };
  const left = useCountdown(attempt.secondsLeft, () => void submit());

  const choose = (option: number) => {
    const next = answers.map((a, i) => (i === index ? option : a));
    setAnswers(next);
    window.clearTimeout(saveTimer.current);
    // Kept on the server, so a closed browser loses nothing. Handing in sends everything again.
    saveTimer.current = window.setTimeout(() => {
      void saveAnswers(attempt.id, next).catch(() => undefined);
    }, 600);
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          Question {index + 1} of {questions.length}
        </p>
        {left !== null && (
          <p
            className={`inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums ${left <= 60 ? 'text-[#B91C1C]' : 'text-[var(--text-heading)]'}`}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Time left</span>
            {clock(left)}
          </p>
        )}
      </div>
      {/* Read out only near the end, not every second. */}
      <p aria-live="polite" className="sr-only">
        {left !== null && left > 0 && left <= 60 ? 'Less than one minute left' : ''}
      </p>

      <fieldset className="mt-4" disabled={sending}>
        <legend className="text-lg leading-7 font-semibold whitespace-pre-line break-words text-[var(--text-heading)]">
          {question.prompt}
        </legend>
        <div className="mt-4 space-y-3">
          {question.options.map((option, i) => (
            <label
              key={option}
              className={[
                'flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-sm',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--focus-ring)]',
                answers[index] === i
                  ? 'border-[var(--navy-700)] bg-[var(--bg-subtle)] font-medium text-[var(--text-heading)]'
                  : 'border-[var(--border-default)] text-[var(--text-body)] hover:bg-[var(--bg-subtle)]',
              ].join(' ')}
            >
              <input
                type="radio"
                name={`question-${index}`}
                checked={answers[index] === i}
                onChange={() => choose(i)}
                className="h-4 w-4 shrink-0 accent-[var(--navy-900)]"
              />
              <span className="min-w-0 break-words">{option}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && <FormAlert message={error} />}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
        <Button variant="secondary" size="md" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          Previous
        </Button>
        <div className="flex flex-wrap gap-2">
          {index < questions.length - 1 && (
            <Button variant="primary" size="md" onClick={() => setIndex(index + 1)}>
              Next
            </Button>
          )}
          <Button
            variant={index === questions.length - 1 ? 'primary' : 'secondary'}
            size="md"
            loading={sending}
            onClick={() => setConfirming(true)}
          >
            Finish
          </Button>
        </div>
      </div>

      <nav aria-label="Questions" className="mt-5 flex flex-wrap gap-2">
        {questions.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Question ${i + 1}, ${answers[i] === null ? 'not answered' : 'answered'}`}
            aria-current={i === index ? 'step' : undefined}
            onClick={() => setIndex(i)}
            className={[
              'h-9 w-9 rounded-[var(--radius-md)] border text-sm font-semibold tabular-nums',
              i === index ? 'ring-2 ring-[var(--orange-600)] ring-offset-2' : '',
              answers[i] === null
                ? 'border-[var(--border-default)] text-[var(--text-heading)]'
                : 'border-[var(--navy-900)] bg-[var(--navy-900)] text-[var(--white)]',
            ].join(' ')}
          >
            {i + 1}
          </button>
        ))}
      </nav>

      <ConfirmDialog
        open={confirming}
        title="Hand in your answers?"
        description={
          open > 0
            ? `You have not answered ${plural(open, 'question')}. You cannot change anything afterwards.`
            : 'You have answered every question. You cannot change anything afterwards.'
        }
        confirmLabel="Hand in"
        loading={sending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void submit()}
      />
    </Card>
  );
}

function Result({ attempt }: { attempt: FinishedAttempt }) {
  const heading = React.useRef<HTMLHeadingElement>(null);
  // The questions are gone, so move to the result instead of leaving the focus nowhere.
  React.useEffect(() => heading.current?.focus(), [attempt.id]);
  const hidden = attempt.questions.some((q) => q.correct === null);
  return (
    <Card>
      <Badge variant={attempt.passed ? 'success' : 'warning'}>
        {attempt.passed ? 'Passed' : 'Not passed'}
      </Badge>
      <h2
        ref={heading}
        tabIndex={-1}
        className="mt-2 text-2xl font-semibold text-[var(--text-heading)] focus:outline-none"
      >
        {attempt.scorePct}%, {attempt.correctCount} of {attempt.questions.length} right
      </h2>
      {hidden && (
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          You need {attempt.passingPct}% to pass. The right answers appear once you pass or have no
          attempts left.
        </p>
      )}
      <ol className="mt-5 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
        {attempt.questions.map((q, i) => (
          <li key={i} className="flex items-start gap-3 py-4">
            {q.right ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0A7C34]" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
            )}
            <div className="min-w-0 text-sm">
              <p className="font-semibold whitespace-pre-line break-words text-[var(--text-heading)]">
                {i + 1}. {q.prompt}
              </p>
              <p className="mt-1 break-words text-[var(--text-body)]">
                <span className="font-medium">{q.right ? 'Right: ' : 'Your answer: '}</span>
                {q.chosen === null ? 'none' : q.options[q.chosen]}
              </p>
              {!q.right && q.correct !== null && (
                <p className="mt-1 break-words text-[var(--text-body)]">
                  <span className="font-medium">Right answer: </span>
                  {q.options[q.correct]}
                </p>
              )}
              {q.explanation && (
                <p className="mt-1 whitespace-pre-line break-words text-[var(--text-secondary)]">
                  {q.explanation}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
