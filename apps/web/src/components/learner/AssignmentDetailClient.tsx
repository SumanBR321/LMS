'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Upload } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { AssignmentItem } from '@/lib/mock-learner';

const STEPS = ['Not started', 'Submitted', 'Under review', 'Graded'] as const;

export function AssignmentDetailClient({ item }: { item: AssignmentItem }) {
  const [status, setStatus] = React.useState(item.status);
  const [notes, setNotes] = React.useState('');
  const [fileName, setFileName] = React.useState('');

  const stepIndex =
    status === 'not_started' ? 0 : status === 'submitted' ? 1 : status === 'under_review' ? 2 : 3;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!notes.trim() && !fileName) return;
    setStatus('submitted');
  };

  return (
    <div className="space-y-6">
      <Link
        href="/assignments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to assignments</span>
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">{item.courseTitle}</p>
            <h2 className="mt-1 text-xl font-semibold text-[var(--text-heading)]">{item.title}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">Due {item.dueDate}</p>
          </div>
          <Badge variant={status === 'graded' ? 'success' : status === 'submitted' ? 'info' : 'neutral'}>
            {STEPS[stepIndex]}
          </Badge>
        </div>

        {/* Status stepper */}
        <div className="mt-6 grid grid-cols-4 gap-2 border-t border-b border-[var(--border-subtle)] py-4">
          {STEPS.map((step, idx) => (
            <div key={step} className="flex items-center gap-2 text-xs">
              <span
                className={[
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  idx <= stepIndex
                    ? 'bg-[var(--navy-700)] text-[var(--white)]'
                    : 'bg-[var(--slate-200)] text-[var(--text-muted)]',
                ].join(' ')}
              >
                {idx + 1}
              </span>
              <span
                className={
                  idx <= stepIndex
                    ? 'font-medium text-[var(--text-heading)]'
                    : 'text-[var(--text-muted)]'
                }
              >
                {step}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-[var(--text-heading)]">Instructions</h3>
          <p className="mt-2 max-w-[70ch] text-sm leading-6 text-[var(--text-body)]">
            {item.instructions}
          </p>
        </div>
      </Card>

      {item.status === 'graded' && (
        <Card>
          <h3 className="text-base font-semibold text-[var(--text-heading)]">Grade &amp; Feedback</h3>
          <p className="mt-2 text-lg font-semibold tabular-nums text-[#0A7C34]">{item.score}</p>
          <p className="mt-2 text-sm text-[var(--text-body)]">{item.feedback}</p>
        </Card>
      )}

      {status === 'not_started' ? (
        <Card>
          <h3 className="text-base font-semibold text-[var(--text-heading)]">Your Submission</h3>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="rounded-[var(--radius-lg)] border-[1.5px] border-dashed border-[var(--border-default)] bg-[var(--bg-subtle)] p-6 text-center">
              <Upload className="mx-auto h-6 w-6 text-[var(--text-secondary)]" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-[var(--text-heading)]">
                Upload PDF, DOCX, or ZIP (max 25 MB)
              </p>
              <input
                type="file"
                accept=".pdf,.docx,.zip"
                onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')}
                className="mt-3 text-xs text-[var(--text-secondary)]"
              />
              {fileName && (
                <p className="mt-2 text-xs font-medium text-[#0A7C34]">Selected: {fileName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="assignment-notes"
                className="text-sm font-medium text-[var(--text-heading)]"
              >
                Written notes
              </label>
              <textarea
                id="assignment-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add notes or paste your summary..."
                className="mt-1.5 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-heading)] focus:border-[var(--orange-600)] focus:outline-none"
              />
            </div>

            <Button type="submit" variant="primary" size="lg">
              Submit assignment
            </Button>
          </form>
        </Card>
      ) : status === 'submitted' ? (
        <Card>
          <div className="flex items-center gap-3 text-sm text-[#0A7C34]">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="font-medium">
              Assignment submitted. Your instructor will review and post feedback here.
            </span>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

