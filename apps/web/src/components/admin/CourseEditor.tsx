'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, SearchX } from 'lucide-react';
import type { CourseStatus } from '@jaskron/shared';
import { CategoryField } from '@/components/admin/CategoryField';
import { CourseStatusBadge } from '@/components/admin/CourseStatusBadge';
import { CurriculumEditor } from '@/components/admin/CurriculumEditor';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog, EmptyState } from '@/components/ui/Feedback';
import { Checkbox, Select, Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  deleteCourse,
  saveCourse,
  setCourseStatus,
  type AdminCourse,
  type AdminModule,
  type Option,
} from '@/lib/admin-api';
import { ApiError } from '@/lib/api-client';
import { formatPrice, plural } from '@/lib/catalog-format';
import { fromForm, toForm, type CourseForm } from '@/lib/course-form';
import { LEVELS } from '@/lib/course-filters';
import { useApi } from '@/lib/use-api';

const TABS = [
  { id: 'details', label: 'Details' },
  { id: 'curriculum', label: 'Curriculum' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'settings', label: 'Settings' },
] as const;

type Instructor = { id: string; fullName: string };
type Dialog = CourseStatus | 'delete' | null;

export function CourseEditor({ id }: { id: string }) {
  const course = useApi<{ course: AdminCourse & { modules: AdminModule[] } }>(`/admin/courses/${id}`);
  const categories = useApi<{ categories: Option[] }>('/admin/categories');
  const instructors = useApi<{ instructors: Instructor[] }>('/admin/instructors');

  if (course.error instanceof ApiError && [400, 404].includes(course.error.status)) {
    return (
      <EmptyState
        icon={<SearchX className="h-8 w-8" aria-hidden="true" />}
        title="Course not found"
        description="It may have been deleted."
        action={
          <Link href="/admin/courses">
            <Button variant="primary" size="md">
              Back to courses
            </Button>
          </Link>
        }
      />
    );
  }
  if (!course.data || !categories.data || !instructors.data) {
    return (
      <LoadState
        error={course.error ?? categories.error ?? instructors.error}
        onRetry={() => {
          course.reload();
          categories.reload();
          instructors.reload();
        }}
      />
    );
  }
  return (
    <EditorContent
      key={id}
      initial={course.data.course}
      categories={categories.data.categories}
      instructors={instructors.data.instructors}
    />
  );
}

function EditorContent({
  initial,
  categories: initialCategories,
  instructors,
}: {
  initial: AdminCourse & { modules: AdminModule[] };
  categories: Option[];
  instructors: Instructor[];
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<(typeof TABS)[number]['id']>('details');
  const [course, setCourse] = React.useState<AdminCourse>(initial);
  const [modules, setModules] = React.useState(initial.modules);
  const [categories, setCategories] = React.useState(initialCategories);
  const [form, setForm] = React.useState<CourseForm>(() => toForm(initial));
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(course));

  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof CourseForm>(key: K, value: CourseForm[K]) => {
    setNotice(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };
  const bind = (key: Exclude<keyof CourseForm, 'certificateEnabled'>) => ({
    value: form[key],
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ) => set(key, e.target.value),
  });

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const result = fromForm(form);
    if ('problem' in result) {
      setError(result.problem);
      return false;
    }
    const updated = await saveCourse(course.id, result.details);
    setCourse(updated);
    setForm(toForm(updated));
    return true;
  };

  const openDialog = (next: Dialog) =>
    // Saved first, so the question shows, and publishes, what is on the screen.
    run(async () => {
      if (next === 'delete' || !dirty || (await save())) setDialog(next);
    });

  const confirmDialog = async (action: Exclude<Dialog, null>) => {
    await (action === 'delete' ? remove() : changeStatus(action));
    setDialog(null);
  };

  const remove = () =>
    run(async () => {
      await deleteCourse(course.id);
      router.push('/admin/courses');
    });

  const changeStatus = (status: CourseStatus) =>
    run(async () => {
      setCourse(await setCourseStatus(course.id, status));
      setNotice(
        status === 'published'
          ? 'Published. The course appears on the website within five minutes.'
          : `The course is now ${status === 'draft' ? 'a draft' : 'archived'} and leaves the website within five minutes.`,
      );
    });

  const losesAccess =
    course.learnerCount > 0
      ? ` ${plural(course.learnerCount, 'learner')} will not be able to open it until it is published again.`
      : '';
  const dialogs: Record<
    Exclude<Dialog, null>,
    { title: string; description: string; confirmLabel: string; destructive?: boolean }
  > = {
    published: {
      title: 'Publish this course?',
      description:
        course.pricePaise === 0
          ? 'It will be free. Anyone with a verified email can join without paying.'
          : `It will be on sale for ${formatPrice(course.pricePaise)}.`,
      confirmLabel: 'Publish',
    },
    draft: {
      title: 'Unpublish this course?',
      description: `It will leave the website and become a draft.${losesAccess}`,
      confirmLabel: 'Unpublish',
    },
    archived: {
      title: 'Archive this course?',
      description: `It will leave the website and stay here for your records.${losesAccess}`,
      confirmLabel: 'Archive',
    },
    delete: {
      title: 'Delete this course?',
      description: `"${course.title}" and its lessons will be removed. This cannot be undone here.`,
      confirmLabel: 'Delete',
      destructive: true,
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to courses</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">{course.title}</h2>
            <CourseStatusBadge status={course.status} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dirty && <span className="text-sm text-[var(--text-secondary)]">Unsaved changes</span>}
          <Button
            type="submit"
            form="course-form"
            variant={course.status === 'published' ? 'primary' : 'secondary'}
            size="md"
            loading={busy && dialog === null}
            disabled={!dirty}
          >
            Save changes
          </Button>
          {course.status === 'published' ? (
            <Link href={`/courses/${course.slug}`} target="_blank">
              <Button variant="secondary" size="md">
                View page
              </Button>
            </Link>
          ) : (
            <Button
              variant="primary"
              size="md"
              disabled={busy}
              onClick={() => void openDialog('published')}
            >
              Publish
            </Button>
          )}
        </div>
      </div>

      {error && <FormAlert message={error} className="" />}
      {notice && (
        <p
          role="status"
          className="rounded-[var(--radius-md)] border border-[#BBF7D0] bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#003D1B]"
        >
          {notice}
        </p>
      )}

      <div className="flex overflow-x-auto border-b border-[var(--border-subtle)]" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={[
              'h-11 shrink-0 px-4 text-sm transition-colors duration-120',
              tab === t.id
                ? 'border-b-2 border-[var(--orange-600)] font-semibold text-[var(--text-heading)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Hidden rather than removed, so a half-written lesson survives a look at another tab. */}
      <div role="tabpanel" aria-label="Curriculum" hidden={tab !== 'curriculum'}>
        <CurriculumEditor
          courseId={course.id}
          modules={modules}
          onChange={(updated) => {
            setModules(updated);
            // An earlier message, such as "add a lesson first", may no longer be true.
            setError(null);
            setNotice(null);
          }}
        />
      </div>

      <form
        id="course-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            if (await save()) setNotice('Changes saved.');
          });
        }}
      >
        {tab === 'details' && (
          <Card className="max-w-[720px] space-y-5">
            <Input label="Course title" required minLength={2} maxLength={200} {...bind('title')} />
            <Input
              label="Web address"
              required
              maxLength={120}
              {...bind('slug')}
              helperText={
                course.status === 'published'
                  ? 'Changing this breaks links that people have already shared.'
                  : `The page will be at /courses/${form.slug}`
              }
            />
            <Textarea
              label="Summary"
              rows={2}
              maxLength={500}
              {...bind('summary')}
              helperText="One or two sentences, shown under the title and in search results."
            />
            <Textarea label="Description" rows={6} maxLength={10000} {...bind('description')} />
            <CategoryField
              categories={categories}
              value={form.categoryId}
              onChange={(value) => set('categoryId', value)}
              onAdded={(added) =>
                setCategories((prev) =>
                  [...prev, added].sort((a, b) => a.name.localeCompare(b.name)),
                )
              }
            />
            {instructors.length > 0 && (
              <Select label="Instructor" {...bind('instructorId')}>
                <option value="">None</option>
                {instructors.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.fullName}
                  </option>
                ))}
              </Select>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Level" {...bind('level')}>
                {LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </Select>
              <Input label="Language" required maxLength={40} {...bind('language')} />
            </div>
            <Textarea
              label="What learners will learn"
              rows={5}
              {...bind('outcomes')}
              helperText="One per line, up to 20."
            />
            <Textarea
              label="Requirements"
              rows={3}
              {...bind('requirements')}
              helperText="One per line, up to 20."
            />
          </Card>
        )}

        {tab === 'pricing' && (
          <Card className="max-w-[560px] space-y-5">
            <Input
              label="Price (₹)"
              required
              inputMode="decimal"
              {...bind('price')}
              helperText="Use 0 for a free course."
            />
            <Input
              label="Price before discount (₹)"
              inputMode="decimal"
              {...bind('compareAt')}
              helperText="Optional. Shown crossed out next to the price."
            />
            <Input
              label="Days of access"
              inputMode="numeric"
              {...bind('accessDays')}
              helperText="Leave empty for lifetime access. Applies to people who join from now on."
            />
          </Card>
        )}

        {tab === 'settings' && (
          <div className="max-w-[560px] space-y-6">
            <Card>
              <Checkbox
                label="Mention a completion certificate"
                helperText="Shown on the course page. Certificates are not issued automatically yet."
                checked={form.certificateEnabled}
                onChange={(e) => set('certificateEnabled', e.target.checked)}
              />
            </Card>
            <Card className="space-y-4">
              <h3 className="text-base font-semibold text-[var(--text-heading)]">Availability</h3>
              <p className="text-sm leading-6 text-[var(--text-secondary)]">
                {plural(course.learnerCount, 'learner')} can currently learn from this course while it
                is published. Courses that learners have joined can be archived but not deleted.
              </p>
              <div className="flex flex-wrap gap-2">
                {course.status !== 'draft' && (
                  <Button
                    variant="secondary"
                    size="md"
                    disabled={busy}
                    onClick={() => void openDialog('draft')}
                  >
                    {course.status === 'published' ? 'Unpublish' : 'Move to drafts'}
                  </Button>
                )}
                {course.status !== 'archived' && (
                  <Button
                    variant="secondary"
                    size="md"
                    disabled={busy}
                    onClick={() => void openDialog('archived')}
                  >
                    Archive
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="md"
                  disabled={busy}
                  onClick={() => void openDialog('delete')}
                >
                  Delete
                </Button>
              </div>
            </Card>
          </div>
        )}
      </form>

      {dialog && (
        <ConfirmDialog
          open
          {...dialogs[dialog]}
          loading={busy}
          onCancel={() => setDialog(null)}
          onConfirm={() => void confirmDialog(dialog)}
        />
      )}
    </div>
  );
}
