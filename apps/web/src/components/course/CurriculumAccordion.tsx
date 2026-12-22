'use client';

import * as React from 'react';
import {
  ChevronDown,
  PlayCircle,
  FileText,
  AlignLeft,
  ListChecks,
  ClipboardList,
  Lock,
} from 'lucide-react';
import type { CatalogLesson, CatalogModule } from '@/lib/catalog';
import { formatDuration, formatLessonLength, plural } from '@/lib/catalog-format';

const lessonTypeIcon: Record<CatalogLesson['type'], React.ReactNode> = {
  video: <PlayCircle className="h-5 w-5 text-[var(--slate-500)]" aria-hidden="true" />,
  document: <FileText className="h-5 w-5 text-[var(--slate-500)]" aria-hidden="true" />,
  text: <AlignLeft className="h-5 w-5 text-[var(--slate-500)]" aria-hidden="true" />,
  quiz: <ListChecks className="h-5 w-5 text-[var(--slate-500)]" aria-hidden="true" />,
  assignment: <ClipboardList className="h-5 w-5 text-[var(--slate-500)]" aria-hidden="true" />,
};

export function CurriculumAccordion({ modules }: { modules: CatalogModule[] }) {
  const [openIds, setOpenIds] = React.useState<string[]>(() =>
    modules.length > 0 ? [modules[0].id] : [],
  );

  const toggleModule = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
      {modules.map((mod) => {
        const isOpen = openIds.includes(mod.id);
        return (
          <div key={mod.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleModule(mod.id)}
              className="flex min-h-[56px] w-full items-center justify-between gap-4 bg-[var(--bg-subtle)] px-5 py-3 text-left transition-colors duration-120 hover:bg-[var(--slate-100)]"
            >
              <div className="min-w-0">
                <p className="text-base font-semibold text-[var(--text-heading)]">{mod.title}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {[
                    plural(mod.lessons.length, 'lesson'),
                    formatDuration(mod.lessons.reduce((sum, l) => sum + l.durationSec, 0)),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <ChevronDown
                className={[
                  'h-5 w-5 shrink-0 text-[var(--text-secondary)] transition-transform duration-200',
                  isOpen ? 'rotate-180' : '',
                ].join(' ')}
                aria-hidden="true"
              />
            </button>

            {isOpen && (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {mod.lessons.map((lesson) => (
                  <li
                    key={lesson.id}
                    className="flex min-h-[48px] items-center justify-between gap-4 px-5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {lessonTypeIcon[lesson.type]}
                      <span className="truncate text-sm text-[var(--text-body)]">{lesson.title}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-xs tabular-nums text-[var(--text-muted)]">
                        {formatLessonLength(lesson.durationSec)}
                      </span>
                      {lesson.isFreePreview ? (
                        <span className="rounded-[var(--radius-sm)] bg-[var(--orange-50)] px-2 py-0.5 text-xs font-semibold text-[var(--orange-800)]">
                          Preview
                        </span>
                      ) : (
                        <Lock className="h-4 w-4 text-[var(--slate-400)]" aria-label="Locked" />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
