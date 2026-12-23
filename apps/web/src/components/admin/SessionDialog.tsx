'use client';

import * as React from 'react';
import { Picked, SearchPicker } from '@/components/admin/SearchPicker';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Feedback';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  createSession,
  saveSession,
  type AdminCourseRow,
  type AdminLiveSession,
} from '@/lib/admin-api';
import { plural } from '@/lib/catalog-format';
import { fromDateTimeField, toDateTimeField } from '@/lib/date-field';

type Course = { id: string; title: string };

/** Plans a live session, or changes one that has not started. */
export function SessionDialog({
  session,
  onDone,
  onClose,
}: {
  session: AdminLiveSession | null;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const formId = React.useId();
  const [course, setCourse] = React.useState<Course | null>(
    session && { id: session.courseId, title: session.courseTitle },
  );
  const [title, setTitle] = React.useState(session?.title ?? '');
  const [at, setAt] = React.useState(session ? toDateTimeField(new Date(session.startsAt)) : '');
  const [length, setLength] = React.useState(String(session?.durationMin ?? 60));
  const [joinUrl, setJoinUrl] = React.useState(session?.joinUrl ?? '');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!course) return setError('Choose a course.');
    setSaving(true);
    setError(null);
    const input = {
      courseId: course.id,
      title,
      startsAt: fromDateTimeField(at),
      durationMin: Number(length),
      joinUrl: joinUrl.trim(),
    };
    try {
      await (session ? saveSession(session.id, input) : createSession(input));
      onDone(session ? 'The session is saved.' : 'The session is planned.');
    } catch (err) {
      setError(adminErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={session ? 'Edit live session' : 'Plan a live session'}
      onClose={() => !saving && onClose()}
      footer={
        <>
          {error && <FormAlert message={error} className="mr-auto min-w-0 flex-1" />}
          <Button variant="secondary" size="md" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" size="md" loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} className="space-y-4">
        {course && session ? (
          <p className="text-sm font-medium text-[var(--text-heading)]">{course.title}</p>
        ) : course ? (
          <Picked removeLabel="Choose another course" onRemove={() => setCourse(null)}>
            {course.title}
          </Picked>
        ) : (
          <SearchPicker<AdminCourseRow>
            label="Course"
            path="/admin/courses"
            listKey="courses"
            status="published"
            name={(c) => c.title}
            detail={(c) => plural(c.learnerCount, 'student')}
            onPick={setCourse}
          />
        )}
        <Input
          label="Title"
          required
          minLength={2}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Date and time"
            type="datetime-local"
            required
            value={at}
            onChange={(e) => setAt(e.target.value)}
            helperText="Indian time."
          />
          <Input
            label="Length (minutes)"
            type="number"
            required
            min={5}
            max={600}
            value={length}
            onChange={(e) => setLength(e.target.value)}
          />
        </div>
        <Input
          label="Meeting link"
          type="url"
          required
          maxLength={1000}
          pattern="https://.*"
          title="A link that starts with https://"
          placeholder="https://meet.google.com/..."
          value={joinUrl}
          onChange={(e) => setJoinUrl(e.target.value)}
          helperText="From Google Meet, Zoom or Teams. Only students of the course see it."
        />
        <p className="text-xs text-[var(--text-secondary)]">
          {session
            ? 'If you change the time, students are told at once.'
            : 'Students are reminded a day before and an hour before.'}
        </p>
      </form>
    </Modal>
  );
}
