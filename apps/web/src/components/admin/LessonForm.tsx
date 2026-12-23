'use client';

import * as React from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Checkbox, Select, Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import type { AdminLesson, LessonInput } from '@/lib/admin-api';
import { formatLessonLength } from '@/lib/catalog-format';
import { parseLength } from '@/lib/course-form';

export const LESSON_TYPES: { value: LessonInput['type']; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'video', label: 'Video' },
  { value: 'document', label: 'Document' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'assignment', label: 'Assignment' },
];

export function LessonForm({
  lesson,
  moduleId: currentModuleId,
  modules = [],
  saving,
  onSave,
  onCancel,
}: {
  lesson?: AdminLesson;
  /** Where the lesson is now, and where it could move. */
  moduleId?: string;
  modules?: { id: string; title: string }[];
  saving: boolean;
  onSave: (input: LessonInput & { moduleId?: string }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = React.useState(lesson?.title ?? '');
  const [type, setType] = React.useState<LessonInput['type']>(lesson?.type ?? 'text');
  const [length, setLength] = React.useState(formatLessonLength(lesson?.durationSec ?? 0));
  const [body, setBody] = React.useState(lesson?.body ?? '');
  const [isFreePreview, setIsFreePreview] = React.useState(lesson?.isFreePreview ?? false);
  const [isRequired, setIsRequired] = React.useState(lesson?.isRequired ?? true);
  const [moduleId, setModuleId] = React.useState(currentModuleId);
  const [problem, setProblem] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const durationSec = parseLength(length);
    if (durationSec === null) {
      setProblem('Enter the length as minutes, or minutes and seconds such as 14:20.');
      return;
    }
    setProblem(null);
    onSave({
      title,
      type,
      durationSec,
      isFreePreview,
      isRequired,
      body: type === 'text' ? body : null,
      ...(moduleId && moduleId !== currentModuleId && { moduleId }),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={lesson ? `Edit ${lesson.title}` : 'New lesson'}
      className="space-y-4 bg-[var(--bg-subtle)] p-5"
    >
      {problem && <FormAlert message={problem} className="" />}
      <Input
        label="Lesson title"
        required
        minLength={2}
        maxLength={200}
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Type"
          value={type}
          onChange={(e) => setType(e.target.value as LessonInput['type'])}
          helperText={
            type === 'text'
              ? undefined
              : type === 'quiz'
                ? 'Save the lesson, then choose Questions next to it.'
                : type === 'assignment'
                  ? 'Save the lesson, then choose Task next to it.'
                  : 'These cannot be added yet. Learners see "not available yet".'
          }
        >
          {LESSON_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
        <Input
          label="Length (minutes)"
          value={length}
          onChange={(e) => setLength(e.target.value)}
          placeholder="14:20"
          helperText="Shown to learners. Leave empty if unknown."
        />
      </div>
      {type === 'text' && (
        <Textarea
          label="Lesson text"
          rows={10}
          maxLength={20000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          helperText="Shown exactly as typed, with line breaks. Formatting and HTML are not supported."
        />
      )}
      {modules.length > 1 && (
        <Select
          label="Module"
          value={moduleId}
          onChange={(e) => setModuleId(e.target.value)}
          helperText="In another module, the lesson goes to the end."
        >
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </Select>
      )}
      <Checkbox
        label="Free preview"
        helperText="Marks the lesson as a preview on the course page."
        checked={isFreePreview}
        onChange={(e) => setIsFreePreview(e.target.checked)}
      />
      <Checkbox
        label="Required to finish the course"
        checked={isRequired}
        onChange={(e) => setIsRequired(e.target.checked)}
      />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" loading={saving}>
          {lesson ? 'Save lesson' : 'Add lesson'}
        </Button>
        <Button type="button" variant="secondary" size="sm" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
