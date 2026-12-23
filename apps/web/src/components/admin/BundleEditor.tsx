'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatInrFromPaise, type CourseStatus } from '@jaskron/shared';
import { BackLink, NotFoundState, Notice } from '@/components/admin/PageHeader';
import { Picked, SearchPicker } from '@/components/admin/SearchPicker';
import { PlannedPrices } from '@/components/admin/PlannedPrices';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { FormAlert } from '@/components/auth/FormAlert';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Feedback';
import { Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  deleteBundle,
  saveBundle,
  setBundleStatus,
  type AdminBundle,
  type BundleCourse,
} from '@/lib/admin-api';
import { ApiError } from '@/lib/api-client';
import { formatPrice, individualTotal } from '@/lib/catalog-format';
import { formatRupees, parseRupees } from '@/lib/course-form';
import { useApi } from '@/lib/use-api';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

type Dialog = CourseStatus | 'delete';

export function BundleEditor({ id }: { id: string }) {
  const { data, error, reload } = useApi<{ bundle: AdminBundle }>(`/admin/bundles/${id}`);
  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return <NotFoundState title="Bundle not found" href="/admin/bundles" back="Back to bundles" />;
  }
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return <EditorContent key={id} initial={data.bundle} />;
}

const toForm = (bundle: AdminBundle) => ({
  title: bundle.title,
  slug: bundle.slug,
  description: bundle.description ?? '',
  price: formatRupees(bundle.pricePaise),
  courses: bundle.courses,
});

/** The form as text, to notice changes. The order of courses does not matter. */
const fingerprint = ({ courses, ...fields }: ReturnType<typeof toForm>) =>
  JSON.stringify([fields, courses.map((c) => c.id).sort()]);

function PriceComparison({ courses, price }: { courses: BundleCourse[]; price: string }) {
  if (courses.length === 0) return null;
  const total = individualTotal(courses);
  const pricePaise = parseRupees(price);
  const saving = !pricePaise ? null : total - pricePaise;
  return (
    <p className="text-sm text-[var(--text-secondary)]">
      Bought one by one, these courses cost {formatInrFromPaise(total)}.{' '}
      {saving !== null && saving > 0 && (
        <span className="font-semibold text-[#0A7C34]">
          Buyers save {formatInrFromPaise(saving)}.
        </span>
      )}
      {saving !== null && saving <= 0 && (
        <span className="font-semibold text-[#B91C1C]">The bundle does not save buyers anything.</span>
      )}
    </p>
  );
}

function EditorContent({ initial }: { initial: AdminBundle }) {
  const router = useRouter();
  const [bundle, setBundle] = React.useState(initial);
  const [form, setForm] = React.useState(() => toForm(initial));
  const [dialog, setDialog] = React.useState<Dialog | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const dirty = fingerprint(form) !== fingerprint(toForm(bundle));
  useUnsavedWarning(dirty);

  const set = (change: Partial<typeof form>) => {
    setNotice(null);
    setForm((prev) => ({ ...prev, ...change }));
  };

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
    const pricePaise = parseRupees(form.price);
    if (pricePaise === null) {
      setError('Enter the price in rupees, such as 4999.');
      return false;
    }
    const updated = await saveBundle(
      bundle.id,
      {
        title: form.title,
        slug: form.slug,
        description: form.description,
        pricePaise,
        courseIds: form.courses.map((c) => c.id),
      },
      bundle.pricePaise,
    );
    setBundle(updated);
    setForm(toForm(updated));
    return true;
  };

  const openDialog = (next: Dialog) =>
    // Saved first, so the question shows, and publishes, what is on the screen.
    run(async () => {
      if (next !== 'delete' && dirty && !(await save())) return;
      // The API refuses these too. Asking first about a sale at ₹0 would only confuse.
      if (next === 'published' && form.courses.filter((c) => c.status === 'published').length < 2) {
        setError('Add at least two published courses before publishing.');
      } else if (next === 'published' && parseRupees(form.price) === 0) {
        setError('Set a price above zero before publishing.');
      } else {
        setDialog(next);
      }
    });

  const confirm = async (action: Dialog) => {
    await run(async () => {
      if (action === 'delete') {
        await deleteBundle(bundle.id);
        router.push('/admin/bundles');
        return;
      }
      setBundle(await setBundleStatus(bundle.id, action));
      setNotice(
        action === 'published'
          ? 'Published. The bundle appears on the website within five minutes.'
          : `The bundle is now ${action === 'draft' ? 'a draft' : 'archived'} and leaves the website within five minutes.`,
      );
    });
    setDialog(null);
  };

  const keepsAccess = 'Learners who bought it keep their courses.';
  const dialogs: Record<
    Dialog,
    { title: string; description: string; confirmLabel: string; destructive?: boolean }
  > = {
    published: {
      title: 'Publish this bundle?',
      description: `It will be on sale for ${formatInrFromPaise(bundle.pricePaise)}.`,
      confirmLabel: 'Publish',
    },
    draft: {
      title: 'Unpublish this bundle?',
      description: `It will leave the website and become a draft. ${keepsAccess}`,
      confirmLabel: 'Unpublish',
    },
    archived: {
      title: 'Archive this bundle?',
      description: `It will leave the website and stay here for your records. ${keepsAccess}`,
      confirmLabel: 'Archive',
    },
    delete: {
      title: 'Delete this bundle?',
      description: `"${bundle.title}" will be deleted. Its courses stay. This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <BackLink href="/admin/bundles">Back to bundles</BackLink>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">{bundle.title}</h2>
            <StatusBadge kind="course" status={bundle.status} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dirty && <span className="text-sm text-[var(--text-secondary)]">Unsaved changes</span>}
          <Button
            type="submit"
            form="bundle-form"
            variant={bundle.status === 'published' ? 'primary' : 'secondary'}
            size="md"
            loading={busy && dialog === null}
            disabled={!dirty}
          >
            Save changes
          </Button>
          {bundle.status === 'published' ? (
            <Link href={`/bundles/${bundle.slug}`} target="_blank">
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
      {notice && <Notice>{notice}</Notice>}

      <form
        id="bundle-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            if (await save()) setNotice('Changes saved.');
          });
        }}
        className="grid items-start gap-6 lg:grid-cols-2"
      >
        <Card className="space-y-5">
          <h3 className="text-base font-semibold text-[var(--text-heading)]">Details</h3>
          <Input
            label="Bundle title"
            required
            minLength={2}
            maxLength={200}
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
          />
          <Input
            label="Web address"
            required
            maxLength={120}
            value={form.slug}
            onChange={(e) => set({ slug: e.target.value })}
            helperText={
              bundle.status === 'published'
                ? 'Changing this breaks links that people have already shared.'
                : `The page will be at /bundles/${form.slug}`
            }
          />
          <Textarea
            label="Description"
            rows={5}
            maxLength={2000}
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Card>

        <Card className="space-y-5">
          <h3 className="text-base font-semibold text-[var(--text-heading)]">Courses and price</h3>
          {form.courses.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">
              No courses yet. Choose at least two published courses.
            </p>
          ) : (
            <ul className="space-y-2">
              {form.courses.map((course) => (
                <li key={course.id}>
                  <Picked
                    removeLabel={`Take ${course.title} out`}
                    onRemove={() => set({ courses: form.courses.filter((c) => c.id !== course.id) })}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{course.title}</span>
                      <span className="flex items-center gap-2 text-xs tabular-nums text-[var(--text-secondary)]">
                        {course.status !== 'published' && (
                          <StatusBadge kind="course" status={course.status} />
                        )}
                        {formatPrice(course.pricePaise)}
                      </span>
                    </span>
                  </Picked>
                </li>
              ))}
            </ul>
          )}
          {form.courses.some((c) => c.status !== 'published') && (
            <p className="text-sm text-[var(--text-secondary)]">
              Courses that are not published stay hidden on the website, but the price stays the same.
            </p>
          )}
          <SearchPicker<BundleCourse>
            label="Add a course"
            path="/admin/courses"
            listKey="courses"
            status="published"
            name={(c) => c.title}
            detail={(c) => formatPrice(c.pricePaise)}
            exclude={form.courses.map((c) => c.id)}
            onPick={(course) => set({ courses: [...form.courses, course] })}
          />
          <Input
            label="Bundle price (₹)"
            required
            inputMode="decimal"
            value={form.price}
            onChange={(e) => set({ price: e.target.value })}
          />
          <PriceComparison courses={form.courses} price={form.price} />
        </Card>
      </form>

      <PlannedPrices item={{ bundleId: bundle.id }} />

      <Card className="space-y-4">
        <h3 className="text-base font-semibold text-[var(--text-heading)]">Availability</h3>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">
          Bundles that have been ordered can be archived but not deleted. {keepsAccess}
        </p>
        <div className="flex flex-wrap gap-2">
          {bundle.status !== 'draft' && (
            <Button
              variant="secondary"
              size="md"
              disabled={busy}
              onClick={() => void openDialog('draft')}
            >
              {bundle.status === 'published' ? 'Unpublish' : 'Move to drafts'}
            </Button>
          )}
          {bundle.status !== 'archived' && (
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

      {dialog && (
        <ConfirmDialog
          open
          {...dialogs[dialog]}
          loading={busy}
          onCancel={() => setDialog(null)}
          onConfirm={() => void confirm(dialog)}
        />
      )}
    </div>
  );
}
