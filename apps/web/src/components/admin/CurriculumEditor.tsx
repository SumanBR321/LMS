'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { LESSON_TYPES, LessonForm } from '@/components/admin/LessonForm';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Feedback';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  createLesson,
  createModule,
  deleteLesson,
  deleteModule,
  orderLessons,
  orderModules,
  renameModule,
  saveLesson,
  type AdminModule,
} from '@/lib/admin-api';
import { formatLessonLength, plural } from '@/lib/catalog-format';

type Editing =
  | { kind: 'new-module' }
  | { kind: 'module' | 'lesson' | 'new-lesson'; id: string }
  | null;

type Removing = { kind: 'module' | 'lesson'; id: string; title: string; lessons: number } | null;

function moved<T extends { id: string }>(items: T[], index: number, by: -1 | 1): string[] {
  const ids = items.map((item) => item.id);
  [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
  return ids;
}

function IconButton({
  label,
  icon: Icon,
  ...props
}: { label: string; icon: typeof Pencil } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--slate-200)] hover:text-[var(--text-heading)] disabled:cursor-not-allowed disabled:opacity-30"
      {...props}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

function ModuleForm({
  initial = '',
  saving,
  onSave,
  onCancel,
}: {
  initial?: string;
  saving: boolean;
  onSave: (title: string) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = React.useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(title);
      }}
      className="space-y-3 bg-[var(--bg-subtle)] p-5"
    >
      <Input
        label="Module title"
        required
        minLength={2}
        maxLength={200}
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" loading={saving}>
          {initial ? 'Save module' : 'Add module'}
        </Button>
        <Button type="button" variant="secondary" size="sm" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Modules and lessons. Each change is saved at once, separately from the rest of the editor. */
export function CurriculumEditor({
  courseId,
  modules,
  onChange,
}: {
  courseId: string;
  modules: AdminModule[];
  onChange: (modules: AdminModule[]) => void;
}) {
  const [editing, setEditing] = React.useState<Editing>(null);
  const [removing, setRemoving] = React.useState<Removing>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const run = async (change: Promise<AdminModule[]>) => {
    setError(null);
    setSaving(true);
    try {
      onChange(await change);
      setEditing(null);
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setSaving(false);
      setRemoving(null);
    }
  };

  const isEditing = (kind: 'module' | 'lesson' | 'new-lesson', id: string) =>
    editing !== null && editing.kind === kind && 'id' in editing && editing.id === id;
  const cancel = () => setEditing(null);
  // Moving or deleting while a form is open would close it and lose what was typed.
  const locked = saving || editing !== null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-secondary)]">
          Changes to modules and lessons are saved immediately.
        </p>
        <Button
          variant="secondary"
          size="sm"
          disabled={locked}
          leadingIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={() => setEditing({ kind: 'new-module' })}
        >
          Add module
        </Button>
      </div>
      {error && <FormAlert message={error} className="" />}

      {modules.length === 0 && editing?.kind !== 'new-module' && (
        <Card>
          <p className="text-sm text-[var(--text-secondary)]">
            No modules yet. Add a module first, then add lessons to it.
          </p>
        </Card>
      )}

      {modules.map((module, moduleIndex) => (
        <Card key={module.id} flush className="overflow-hidden">
          {isEditing('module', module.id) ? (
            <ModuleForm
              initial={module.title}
              saving={saving}
              onSave={(title) => void run(renameModule(module.id, title))}
              onCancel={cancel}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-subtle)] px-5 py-3">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-[var(--text-heading)]">
                  {module.title}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {plural(module.lessons.length, 'lesson')}
                </p>
              </div>
              <div className="flex items-center">
                <IconButton
                  label={`Move ${module.title} up`}
                  icon={ArrowUp}
                  disabled={locked || moduleIndex === 0}
                  onClick={() => void run(orderModules(courseId, moved(modules, moduleIndex, -1)))}
                />
                <IconButton
                  label={`Move ${module.title} down`}
                  icon={ArrowDown}
                  disabled={locked || moduleIndex === modules.length - 1}
                  onClick={() => void run(orderModules(courseId, moved(modules, moduleIndex, 1)))}
                />
                <IconButton
                  label={`Rename ${module.title}`}
                  icon={Pencil}
                  disabled={locked}
                  onClick={() => setEditing({ kind: 'module', id: module.id })}
                />
                <IconButton
                  label={`Delete ${module.title}`}
                  icon={Trash2}
                  disabled={locked}
                  onClick={() =>
                    setRemoving({
                      kind: 'module',
                      id: module.id,
                      title: module.title,
                      lessons: module.lessons.length,
                    })
                  }
                />
              </div>
            </div>
          )}

          <ul className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {module.lessons.map((lesson, lessonIndex) => (
              <li key={lesson.id}>
                {isEditing('lesson', lesson.id) ? (
                  <LessonForm
                    lesson={lesson}
                    moduleId={module.id}
                    modules={modules}
                    saving={saving}
                    onSave={(input) => void run(saveLesson(lesson.id, input))}
                    onCancel={cancel}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-heading)]">
                        {lesson.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {[
                          LESSON_TYPES.find((t) => t.value === lesson.type)?.label,
                          formatLessonLength(lesson.durationSec),
                          lesson.isFreePreview && 'Free preview',
                          !lesson.isRequired && 'Optional',
                          lesson.type === 'text' && !lesson.body && 'No text yet',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center">
                      {(lesson.type === 'quiz' || lesson.type === 'assignment') && (
                        <Link
                          href={`/admin/courses/${courseId}/${lesson.type}/${lesson.id}`}
                          aria-label={`${lesson.type === 'quiz' ? 'Questions' : 'Task'} of ${lesson.title}`}
                          className="mr-2 text-sm font-medium text-[var(--text-link)] hover:underline"
                        >
                          {lesson.type === 'quiz' ? 'Questions' : 'Task'}
                        </Link>
                      )}
                      <IconButton
                        label={`Move ${lesson.title} up`}
                        icon={ArrowUp}
                        disabled={locked || lessonIndex === 0}
                        onClick={() =>
                          void run(orderLessons(module.id, moved(module.lessons, lessonIndex, -1)))
                        }
                      />
                      <IconButton
                        label={`Move ${lesson.title} down`}
                        icon={ArrowDown}
                        disabled={locked || lessonIndex === module.lessons.length - 1}
                        onClick={() =>
                          void run(orderLessons(module.id, moved(module.lessons, lessonIndex, 1)))
                        }
                      />
                      <IconButton
                        label={`Edit ${lesson.title}`}
                        icon={Pencil}
                        disabled={locked}
                        onClick={() => setEditing({ kind: 'lesson', id: lesson.id })}
                      />
                      <IconButton
                        label={`Delete ${lesson.title}`}
                        icon={Trash2}
                        disabled={locked}
                        onClick={() =>
                          setRemoving({
                            kind: 'lesson',
                            id: lesson.id,
                            title: lesson.title,
                            lessons: 1,
                          })
                        }
                      />
                    </div>
                  </div>
                )}
              </li>
            ))}
            <li>
              {isEditing('new-lesson', module.id) ? (
                <LessonForm
                  saving={saving}
                  onSave={(input) => void run(createLesson(module.id, input))}
                  onCancel={cancel}
                />
              ) : (
                <div className="px-5 py-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={locked}
                    aria-label={`Add lesson to ${module.title}`}
                    leadingIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setEditing({ kind: 'new-lesson', id: module.id })}
                  >
                    Add lesson
                  </Button>
                </div>
              )}
            </li>
          </ul>
        </Card>
      ))}

      {editing?.kind === 'new-module' && (
        <Card flush className="overflow-hidden">
          <ModuleForm
            saving={saving}
            onSave={(title) => void run(createModule(courseId, title))}
            onCancel={cancel}
          />
        </Card>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={`Delete this ${removing?.kind ?? 'item'}?`}
        description={
          removing?.kind === 'module'
            ? `"${removing.title}" and its ${plural(removing.lessons, 'lesson')} will be deleted, along with learners' progress on them. This cannot be undone.`
            : `"${removing?.title}" will be deleted, along with learners' progress on it. This cannot be undone.`
        }
        confirmLabel="Delete"
        destructive
        loading={saving}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          void run(removing.kind === 'module' ? deleteModule(removing.id) : deleteLesson(removing.id));
        }}
      />
    </div>
  );
}
