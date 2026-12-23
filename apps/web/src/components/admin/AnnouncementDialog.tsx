'use client';

import * as React from 'react';
import { formatIstDateTime } from '@jaskron/shared';
import { Picked, SearchPicker } from '@/components/admin/SearchPicker';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Feedback';
import { Checkbox, Select, Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  createAnnouncement,
  saveAnnouncement,
  type AdminAnnouncement,
  type AnnouncementInput,
  type AudienceSize,
} from '@/lib/admin-api';
import { plural } from '@/lib/catalog-format';
import { fromDateTimeField, toDateTimeField } from '@/lib/date-field';
import { useApi } from '@/lib/use-api';

const toForm = (a: AdminAnnouncement | null) => ({
  title: a?.title ?? '',
  body: a?.body ?? '',
  audience: a?.audience ?? 'all',
  target: a?.audienceId ? { id: a.audienceId, title: a.audienceTitle ?? '' } : null,
  sendEmail: a?.sendEmail ?? false,
  later: a !== null,
  at: a ? toDateTimeField(new Date(a.publishAt)) : '',
});

/** Writes an announcement, or changes one that is still waiting. Shows it once more before sending. */
export function AnnouncementDialog({
  announcement,
  onDone,
  onClose,
}: {
  announcement: AdminAnnouncement | null;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const formId = React.useId();
  const [form, setForm] = React.useState(() => toForm(announcement));
  const [reviewing, setReviewing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const set = (change: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...change }));

  const { audience, target } = form;
  const chosen = audience === 'all' || target !== null;
  const { data: size, error: sizeError } = useApi<AudienceSize>(
    `/admin/announcements/audience?audience=${
      audience !== 'all' && target ? `${audience}&audienceId=${target.id}` : 'all'
    }`,
  );
  const reach = size && chosen ? plural(size.people, 'student') : null;

  const review = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!chosen) return setError(`Choose a ${audience}.`);
    if (form.later && Date.parse(fromDateTimeField(form.at)) <= Date.now()) {
      return setError('Choose a time in the future.');
    }
    setError(null);
    setReviewing(true);
  };

  const send = async () => {
    setSaving(true);
    setError(null);
    const input: AnnouncementInput = {
      title: form.title,
      body: form.body,
      audience,
      audienceId: audience === 'all' ? null : target!.id,
      sendEmail: form.sendEmail,
      publishAt: form.later ? fromDateTimeField(form.at) : null,
    };
    try {
      const { announcement: saved } = await (announcement
        ? saveAnnouncement(announcement.id, input)
        : createAnnouncement(input));
      onDone(
        saved.sentAt
          ? `Sent to ${plural(saved.people, 'student')}.${saved.emailsWaiting > 0 ? ' Emails are on their way.' : ''}`
          : `Scheduled for ${formatIstDateTime(saved.publishAt)}.`,
      );
    } catch (err) {
      setError(adminErrorMessage(err));
      setSaving(false);
    }
  };

  const facts: [string, string][] = [
    [
      'Who gets it',
      audience === 'all'
        ? 'All students'
        : `${audience === 'course' ? 'Students of' : 'Buyers of'} ${target?.title}`,
    ],
    ['When', form.later && form.at ? formatIstDateTime(fromDateTimeField(form.at)) : 'Now'],
    ['Reaches', `${reach ?? 'Counting'}${form.later ? ' today' : ''}`],
    ['By email', form.sendEmail ? `Yes, to ${size?.emails ?? 0} of them` : 'No'],
  ];

  return (
    <Modal
      open
      title={reviewing ? 'Check and send' : announcement ? 'Edit announcement' : 'New announcement'}
      onClose={() => !saving && onClose()}
      footer={
        <>
          {error && <FormAlert message={error} className="mr-auto min-w-0 flex-1" />}
          {/* Keys, so that the second click of a double click cannot land on "Send". */}
          {reviewing ? (
            <React.Fragment key="review">
              <Button
                variant="secondary"
                size="md"
                disabled={saving}
                onClick={() => {
                  setError(null);
                  setReviewing(false);
                }}
              >
                Back
              </Button>
              <Button
                variant="primary"
                size="md"
                loading={saving}
                disabled={!form.later && !size?.people}
                onClick={() => void send()}
              >
                {form.later ? 'Schedule' : 'Send now'}
              </Button>
            </React.Fragment>
          ) : (
            <React.Fragment key="edit">
              <Button variant="secondary" size="md" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" form={formId} variant="primary" size="md">
                Continue
              </Button>
            </React.Fragment>
          )}
        </>
      }
    >
      {reviewing ? (
        <div className="space-y-5">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
                <dd className="mt-0.5 font-medium break-words text-[var(--text-heading)]">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <h4 className="text-sm font-semibold break-words text-[var(--text-heading)]">
              {form.title}
            </h4>
            <p className="mt-1 text-sm leading-6 whitespace-pre-line break-words text-[var(--text-body)]">
              {form.body}
            </p>
          </div>
          {!form.later && size?.people === 0 && (
            <p role="status" className="text-sm font-medium text-[#B91C1C]">
              There is nobody to send this to yet.
            </p>
          )}
          {!form.later && (
            <p className="text-xs text-[var(--text-secondary)]">
              A sent announcement cannot be changed. Emails cannot be called back.
            </p>
          )}
        </div>
      ) : (
        <form id={formId} onSubmit={review} className="space-y-4">
          <Input
            label="Title"
            required
            minLength={3}
            maxLength={120}
            autoComplete="off"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
          />
          <Textarea
            label="Message"
            required
            rows={5}
            minLength={3}
            maxLength={2000}
            value={form.body}
            onChange={(e) => set({ body: e.target.value })}
            helperText="Plain text, up to 2,000 characters."
          />
          <Select
            label="Who gets it"
            value={audience}
            onChange={(e) => set({ audience: e.target.value as typeof audience, target: null })}
          >
            <option value="all">All students</option>
            <option value="course">Students of one course</option>
            <option value="bundle">Buyers of one bundle</option>
          </Select>
          {audience !== 'all' &&
            (target ? (
              <Picked removeLabel={`Choose another ${audience}`} onRemove={() => set({ target: null })}>
                {target.title}
              </Picked>
            ) : (
              <SearchPicker<{ id: string; title: string }>
                key={audience}
                label={audience === 'course' ? 'Course' : 'Bundle'}
                path={`/admin/${audience}s`}
                listKey={`${audience}s`}
                name={(i) => i.title}
                detail={() => ''}
                onPick={({ id, title }) => set({ target: { id, title } })}
              />
            ))}
          <p role="status" className="text-xs text-[var(--text-secondary)]">
            {reach
              ? `Reaches ${reach}.`
              : chosen && (sizeError ? 'Could not count the students.' : 'Counting students.')}
          </p>
          <Checkbox
            label="Also send it by email"
            helperText={
              size && !size.emailReady
                ? 'Email is not set up on the server.'
                : 'Only to students with a verified address who have not turned these emails off.'
            }
            checked={form.sendEmail}
            disabled={size ? !size.emailReady && !form.sendEmail : false}
            onChange={(e) => set({ sendEmail: e.target.checked })}
          />
          <Checkbox
            label="Send it later"
            checked={form.later}
            onChange={(e) => set({ later: e.target.checked })}
          />
          {form.later && (
            <Input
              label="Date and time"
              type="datetime-local"
              required
              value={form.at}
              onChange={(e) => set({ at: e.target.value })}
              helperText="Indian time."
            />
          )}
        </form>
      )}
    </Modal>
  );
}
