'use client';

import * as React from 'react';
import { formatInrFromPaise, formatIstDateTime } from '@jaskron/shared';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  deletePlannedPrice,
  planPrice,
  type PlannedPrice,
  type PricedItem,
} from '@/lib/admin-api';
import { formatPrice } from '@/lib/catalog-format';
import { parseRupees } from '@/lib/course-form';
import { fromDateTimeField } from '@/lib/date-field';
import { useApi } from '@/lib/use-api';

const EMPTY = { price: '', compareAt: '', from: '', until: '' };

/** Prices that start later, such as a weekend sale. The server switches them by itself. */
export function PlannedPrices({ item }: { item: PricedItem }) {
  const isCourse = 'courseId' in item;
  const query = new URLSearchParams(item as Record<string, string>);
  const { data, error, reload } = useApi<{ changes: PlannedPrice[] }>(
    `/admin/price-changes?${query}`,
  );
  const [form, setForm] = React.useState(EMPTY);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value })),
  });
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      reload();
      return true;
    } catch (err) {
      setProblem(adminErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const pricePaise = parseRupees(form.price);
    const compareAtPaise = form.compareAt.trim() ? parseRupees(form.compareAt) : null;
    if (pricePaise === null || (form.compareAt.trim() && compareAtPaise === null)) {
      return setProblem('Enter prices in rupees, such as 4999.');
    }
    void run(() =>
      planPrice(item, {
        pricePaise,
        compareAtPaise,
        startsAt: fromDateTimeField(form.from),
        endsAt: form.until ? fromDateTimeField(form.until) : null,
      }),
    ).then((done) => done && setForm(EMPTY));
  };

  return (
    <Card className="mt-6 max-w-[560px] space-y-5">
      <div>
        <h3 className="text-base font-semibold text-[var(--text-heading)]">Planned prices</h3>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          The price changes by itself at the chosen time. Visitors may see it up to five minutes
          later, but always pay the current price.
        </p>
      </div>
      {problem && <FormAlert message={problem} className="" />}
      {!data ? (
        <p role="status" className="text-sm text-[var(--text-secondary)]">
          {error ? 'Could not load the planned prices.' : 'Loading'}
        </p>
      ) : (
        data.changes.length > 0 && (
          <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
            {data.changes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <p className="text-sm text-[var(--text-heading)]">
                  <span className="font-semibold tabular-nums">{formatPrice(c.pricePaise)}</span>
                  {c.compareAtPaise !== null && (
                    <s className="ml-2 text-[var(--text-secondary)]">
                      {formatInrFromPaise(c.compareAtPaise)}
                    </s>
                  )}
                  <span className="block text-xs text-[var(--text-secondary)]">
                    from {formatIstDateTime(c.startsAt)}
                  </span>
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  aria-label={`Delete the price planned from ${formatIstDateTime(c.startsAt)}`}
                  onClick={() => void run(() => deletePlannedPrice(c.id))}
                >
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )
      )}
      <form onSubmit={submit} className="space-y-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Input label="New price (₹)" required inputMode="decimal" {...bind('price')} />
          {isCourse && (
            <Input
              label="Crossed-out price (₹)"
              inputMode="decimal"
              {...bind('compareAt')}
              helperText="Optional."
            />
          )}
          <Input label="From" type="datetime-local" required {...bind('from')} helperText="Indian time." />
          <Input
            label="Until"
            type="datetime-local"
            {...bind('until')}
            helperText="Optional. Then today's price returns."
          />
        </div>
        <Button type="submit" variant="secondary" size="md" disabled={busy}>
          Plan this price
        </Button>
      </form>
    </Card>
  );
}
