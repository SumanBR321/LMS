'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { BackLink, NotFoundState, Notice } from '@/components/admin/PageHeader';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { adminErrorMessage, saveQuiz, type AdminQuiz, type QuizInput } from '@/lib/admin-api';
import { ApiError } from '@/lib/api-client';
import { plural } from '@/lib/catalog-format';
import { useApi } from '@/lib/use-api';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

/** `key` keeps the inputs apart while questions move. It is never saved. */
interface Question {
  key: number;
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
}

let nextKey = 0;
const emptyQuestion = (): Question => ({
  key: nextKey++,
  prompt: '',
  options: ['', ''],
  correct: 0,
  explanation: '',
});

const toForm = (quiz: QuizInput | null) => ({
  passingPct: String(quiz?.passingPct ?? 70),
  durationMin: quiz?.durationMin?.toString() ?? '',
  maxAttempts: quiz?.maxAttempts?.toString() ?? '',
  questions: quiz
    ? quiz.questions.map((q) => ({ ...q, key: nextKey++, explanation: q.explanation ?? '' }))
    : [emptyQuestion()],
});
type Form = ReturnType<typeof toForm>;

const toInput = (form: Form): QuizInput => ({
  passingPct: Number(form.passingPct),
  durationMin: form.durationMin ? Number(form.durationMin) : null,
  maxAttempts: form.maxAttempts ? Number(form.maxAttempts) : null,
  questions: form.questions.map(({ prompt, options, correct, explanation }) => ({
    prompt,
    options,
    correct,
    explanation: explanation || null,
  })),
});

export function QuizEditor({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { data, error, reload } = useApi<AdminQuiz>(`/admin/lessons/${lessonId}/quiz`);
  const back = `/admin/courses/${courseId}`;
  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return <NotFoundState title="Quiz not found" href={back} back="Back to the course" />;
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return <EditorContent key={lessonId} data={data} back={back} />;
}

function EditorContent({ data: { lesson, quiz, results }, back }: { data: AdminQuiz; back: string }) {
  const [form, setForm] = React.useState(() => toForm(quiz));
  const [saved, setSaved] = React.useState(() => (quiz ? JSON.stringify(toInput(form)) : ''));
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const dirty = JSON.stringify(toInput(form)) !== saved;
  useUnsavedWarning(dirty && saved !== '');

  const set = (change: Partial<Form>) => {
    setNotice(null);
    setForm((prev) => ({ ...prev, ...change }));
  };
  const setQuestion = (index: number, change: Partial<Question>) =>
    set({ questions: form.questions.map((q, i) => (i === index ? { ...q, ...change } : q)) });
  const move = (index: number, by: -1 | 1) => {
    const questions = [...form.questions];
    [questions[index], questions[index + by]] = [questions[index + by], questions[index]];
    set({ questions });
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const input = toInput(form);
      await saveQuiz(lesson.id, input);
      setSaved(JSON.stringify(input));
      setNotice('The quiz is saved. Attempts that already started keep their questions.');
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const number = (key: 'passingPct' | 'durationMin' | 'maxAttempts') => ({
    type: 'number',
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: e.target.value }),
  });
  const iconButton =
    'inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--slate-200)] hover:text-[var(--text-heading)] disabled:cursor-not-allowed disabled:opacity-30';

  return (
    <form onSubmit={(e) => void submit(e)} className="max-w-[800px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <BackLink href={back}>Back to the course</BackLink>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">{lesson.title}</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {lesson.courseTitle}.{' '}
            {results.attempts > 0
              ? `${plural(results.learners, 'student')} tried it, ${results.passed} passed.`
              : 'Nobody has tried it yet.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {dirty && <span className="text-sm text-[var(--text-secondary)]">Unsaved changes</span>}
          <Button type="submit" variant="primary" size="md" loading={busy} disabled={!dirty}>
            Save quiz
          </Button>
        </div>
      </div>
      {error && <FormAlert message={error} className="" />}
      {notice && <Notice>{notice}</Notice>}

      <Card className="grid items-start gap-4 sm:grid-cols-3">
        <Input label="Score to pass (%)" required min={1} max={100} {...number('passingPct')} />
        <Input
          label="Time limit (minutes)"
          min={1}
          max={600}
          {...number('durationMin')}
          helperText="Leave empty for no limit."
        />
        <Input
          label="Attempts"
          min={1}
          max={100}
          {...number('maxAttempts')}
          helperText="Leave empty for no limit."
        />
      </Card>

      {form.questions.map((q, index) => (
        <Card key={q.key} className="space-y-4" role="group" aria-label={`Question ${index + 1}`}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-[var(--text-heading)]">
              Question {index + 1}
            </h3>
            <div className="flex">
              <button
                type="button"
                aria-label={`Move question ${index + 1} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className={iconButton}
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move question ${index + 1} down`}
                disabled={index === form.questions.length - 1}
                onClick={() => move(index, 1)}
                className={iconButton}
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Delete question ${index + 1}`}
                disabled={form.questions.length === 1}
                onClick={() => set({ questions: form.questions.filter((_, i) => i !== index) })}
                className={iconButton}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <Textarea
            label="Question"
            required
            rows={2}
            maxLength={1000}
            value={q.prompt}
            onChange={(e) => setQuestion(index, { prompt: e.target.value })}
          />
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[var(--text-heading)]">
              Answers. Mark the right one.
            </legend>
            {q.options.map((option, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`correct-${q.key}`}
                  aria-label={`Answer ${i + 1} is right`}
                  checked={q.correct === i}
                  onChange={() => setQuestion(index, { correct: i })}
                  className="h-4 w-4 shrink-0 accent-[var(--orange-600)]"
                />
                <div className="flex-1">
                  <Input
                    aria-label={`Answer ${i + 1}`}
                    required
                    maxLength={300}
                    value={option}
                    onChange={(e) =>
                      setQuestion(index, {
                        options: q.options.map((o, j) => (j === i ? e.target.value : o)),
                      })
                    }
                  />
                </div>
                <button
                  type="button"
                  aria-label={`Delete answer ${i + 1}`}
                  disabled={q.options.length <= 2}
                  onClick={() =>
                    setQuestion(index, {
                      options: q.options.filter((_, j) => j !== i),
                      // Keep the mark on the same answer.
                      correct: q.correct === i ? 0 : q.correct > i ? q.correct - 1 : q.correct,
                    })
                  }
                  className={iconButton}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
            {q.options.length < 8 && (
              <Button
                variant="link"
                size="sm"
                className="text-sm"
                onClick={() => setQuestion(index, { options: [...q.options, ''] })}
              >
                Add an answer
              </Button>
            )}
          </fieldset>
          <Textarea
            label="Explanation"
            rows={2}
            maxLength={1000}
            value={q.explanation}
            onChange={(e) => setQuestion(index, { explanation: e.target.value })}
            helperText="Optional. Shown with the right answer, once a student has passed or used all attempts."
          />
        </Card>
      ))}
      <Button
        variant="secondary"
        size="md"
        leadingIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
        disabled={form.questions.length >= 100}
        onClick={() => set({ questions: [...form.questions, emptyQuestion()] })}
      >
        Add question
      </Button>
    </form>
  );
}
