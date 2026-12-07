'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import type { AssessmentItem } from '@/lib/mock-learner';

export function QuizRunnerClient({ quiz }: { quiz: AssessmentItem }) {
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [submitted, setSubmitted] = React.useState(false);

  const question = quiz.questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const correctCount = quiz.questions.filter((q) => answers[q.id] === q.correctIndex).length;
  const scorePct = Math.round((correctCount / quiz.questions.length) * 100);

  if (submitted) {
    return (
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Badge variant={scorePct >= 70 ? 'success' : 'warning'}>
                {scorePct >= 70 ? 'Passed' : 'Needs Review'}
              </Badge>
              <h2 className="mt-2 text-2xl font-semibold text-[var(--text-heading)]">
                Score: {scorePct}% ({correctCount} / {quiz.questions.length})
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                In production, quiz grading and eligibility are computed strictly server-side.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setAnswers({});
                  setCurrentIndex(0);
                  setSubmitted(false);
                }}
              >
                Retry
              </Button>
              <Link href="/assessments">
                <Button variant="primary" size="md">
                  All assessments
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          {quiz.questions.map((q, idx) => {
            const chosen = answers[q.id];
            const isCorrect = chosen === q.correctIndex;
            return (
              <Card key={q.id} compact>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-[var(--text-heading)]">
                    Q{idx + 1}. {q.prompt}
                  </p>
                  {isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0A7C34]" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Correct answer: <span className="font-semibold">{q.options[q.correctIndex]}</span>
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{q.explanation}</p>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/assessments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to assessments</span>
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold tabular-nums text-[var(--text-heading)]">
          <Clock className="h-3.5 w-3.5 text-[var(--orange-600)]" aria-hidden="true" />
          {quiz.durationMin}:00
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Question {currentIndex + 1} of {quiz.questions.length}
          </p>
          <h2 className="mt-2 text-lg leading-7 font-semibold text-[var(--text-heading)]">
            {question.prompt}
          </h2>

          <div className="mt-5 space-y-3" role="radiogroup" aria-label={question.prompt}>
            {question.options.map((opt, idx) => {
              const selected = answers[question.id] === idx;
              return (
                <button
                  key={opt}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: idx }))}
                  className={[
                    'flex min-h-[52px] w-full items-center gap-3 rounded-[var(--radius-md)] px-4 py-3 text-left text-sm transition-colors duration-120',
                    selected
                      ? 'border-2 border-[var(--navy-700)] bg-[var(--bg-subtle)] font-medium text-[var(--text-heading)]'
                      : 'border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:bg-[var(--bg-subtle)]',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs',
                      selected
                        ? 'border-[var(--navy-900)] bg-[var(--navy-900)] text-[var(--white)]'
                        : 'border-[var(--border-strong)]',
                    ].join(' ')}
                  >
                    {selected ? '✓' : ''}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
            <Button
              variant="secondary"
              size="md"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            >
              Previous
            </Button>

            {currentIndex < quiz.questions.length - 1 ? (
              <Button
                variant="primary"
                size="md"
                onClick={() => setCurrentIndex((i) => Math.min(quiz.questions.length - 1, i + 1))}
              >
                Next question
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={() => setSubmitted(true)}
              >
                Submit quiz ({answeredCount}/{quiz.questions.length})
              </Button>
            )}
          </div>
        </Card>

        <aside className="lg:col-span-4">
          <Card compact>
            <h3 className="text-sm font-semibold text-[var(--text-heading)]">Question Navigator</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {quiz.questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = answers[q.id] !== undefined;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={[
                      'h-10 w-10 rounded-[var(--radius-md)] text-sm font-semibold tabular-nums',
                      isCurrent
                        ? 'ring-2 ring-[var(--orange-600)] ring-offset-2'
                        : '',
                      isAnswered
                        ? 'bg-[var(--navy-900)] text-[var(--white)]'
                        : 'border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-heading)]',
                    ].join(' ')}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

