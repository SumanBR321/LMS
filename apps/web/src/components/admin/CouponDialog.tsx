'use client';

import * as React from 'react';
import { Picked, SearchPicker } from '@/components/admin/SearchPicker';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Feedback';
import { Checkbox, Select } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import {
  adminErrorMessage,
  createCoupon,
  saveCoupon,
  type AdminCoupon,
  type CouponInput,
} from '@/lib/admin-api';
import { formatPrice } from '@/lib/catalog-format';
import { formatRupees, parseRupees } from '@/lib/course-form';
import { endOfDay, startOfDay, toDateField } from '@/lib/date-field';

type Item = AdminCoupon['items'][number];
type Priced = Item & { pricePaise: number };

/** Eight characters that are hard to guess and easy to read out: no 0, O, 1, I or L. */
function suggestCode(): string {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => letters[n % letters.length]).join(
    '',
  );
}

const toForm = (coupon: AdminCoupon | null) => ({
  code: coupon?.code ?? '',
  type: coupon?.type ?? 'percent',
  value: coupon ? (coupon.type === 'percent' ? String(coupon.value) : formatRupees(coupon.value)) : '',
  maxRedemptions: coupon?.maxRedemptions?.toString() ?? '',
  perUserLimit: String(coupon?.perUserLimit ?? 1),
  firstDay: toDateField(coupon?.validFrom ?? null),
  lastDay: toDateField(coupon?.validTo ?? null),
  minAmount: coupon?.minAmountPaise ? formatRupees(coupon.minAmountPaise) : '',
  limited: (coupon?.items.length ?? 0) > 0,
  items: coupon?.items ?? [],
  active: coupon?.active ?? true,
});

/** Returns what to save, or what is wrong with it. The API checks everything again. */
function fromForm(form: ReturnType<typeof toForm>): { input: CouponInput } | { problem: string } {
  const wholeNumber = (text: string) => (/^[1-9]\d{0,5}$/.test(text.trim()) ? Number(text) : null);
  const percent = form.type === 'percent';
  const value = percent ? wholeNumber(form.value) : parseRupees(form.value);
  if (!value || (percent && value > 99)) {
    return {
      problem: percent
        ? 'Enter the discount as a whole percent from 1 to 99.'
        : 'Enter the discount in rupees, such as 500.',
    };
  }
  const maxRedemptions = wholeNumber(form.maxRedemptions);
  if (form.maxRedemptions.trim() && !maxRedemptions) {
    return { problem: 'Enter the total uses as a whole number, or leave it empty.' };
  }
  const perUserLimit = wholeNumber(form.perUserLimit);
  if (!perUserLimit) return { problem: 'Enter the uses per student as a whole number, such as 1.' };
  const minAmountPaise = form.minAmount.trim() ? parseRupees(form.minAmount) : null;
  if (form.minAmount.trim() && minAmountPaise === null) {
    return { problem: 'Enter the smallest order in rupees, or leave it empty.' };
  }
  if (form.firstDay && form.lastDay && form.lastDay < form.firstDay) {
    return { problem: 'The last day must not be before the first day.' };
  }
  if (form.limited && form.items.length === 0) {
    return { problem: 'Choose at least one course or bundle.' };
  }
  return {
    input: {
      type: form.type,
      value,
      maxRedemptions,
      perUserLimit,
      validFrom: startOfDay(form.firstDay),
      validTo: endOfDay(form.lastDay),
      minAmountPaise,
      itemIds: form.limited ? form.items.map((i) => i.id) : [],
      active: form.active,
    },
  };
}

/** Creates a coupon, or changes the given one. */
export function CouponDialog({
  coupon,
  onDone,
  onClose,
}: {
  coupon: AdminCoupon | null;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const formId = React.useId();
  const [form, setForm] = React.useState(() => toForm(coupon));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const set = (change: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...change }));
  const bind = (
    key: 'value' | 'maxRedemptions' | 'perUserLimit' | 'firstDay' | 'lastDay' | 'minAmount',
  ) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: e.target.value }),
  });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const result = fromForm(form);
    if ('problem' in result) {
      setError(result.problem);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const code = form.code.trim().toUpperCase();
      await (coupon ? saveCoupon(coupon.id, result.input) : createCoupon({ ...result.input, code }));
      onDone(coupon ? `${code} is saved.` : `${code} is ready to use.`);
    } catch (err) {
      setError(adminErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={coupon ? `Edit ${coupon.code}` : 'Create coupon'}
      onClose={() => !saving && onClose()}
      footer={
        <>
          {/* Here rather than at the top, so it is seen without scrolling back up. */}
          {error && <FormAlert message={error} className="mr-auto min-w-0 flex-1" />}
          <Button variant="secondary" size="md" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" size="md" loading={saving}>
            {coupon ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} className="space-y-4">
        {!coupon && (
          <div className="space-y-2">
            <Input
              label="Code"
              required
              minLength={4}
              maxLength={20}
              pattern="[A-Za-z0-9]+"
              title="Letters and numbers only"
              autoComplete="off"
              className="font-mono uppercase"
              value={form.code}
              onChange={(e) => set({ code: e.target.value })}
              helperText="4 to 20 letters and numbers. It cannot be changed later."
            />
            <Button variant="link" size="sm" onClick={() => set({ code: suggestCode() })}>
              Suggest a code
            </Button>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Kind of discount"
            value={form.type}
            onChange={(e) => set({ type: e.target.value as typeof form.type, value: '' })}
          >
            <option value="percent">Percent off</option>
            <option value="flat">Rupees off</option>
          </Select>
          <Input
            label={form.type === 'percent' ? 'Percent off' : 'Rupees off (₹)'}
            required
            inputMode="decimal"
            {...bind('value')}
          />
          <Input
            label="First day"
            type="date"
            {...bind('firstDay')}
            helperText="Leave empty to start now."
          />
          <Input
            label="Last day"
            type="date"
            min={form.firstDay || undefined}
            {...bind('lastDay')}
            helperText="Leave empty for no end."
          />
          <Input
            label="Total uses"
            inputMode="numeric"
            {...bind('maxRedemptions')}
            helperText="Leave empty for no limit."
          />
          <Input label="Uses per student" required inputMode="numeric" {...bind('perUserLimit')} />
          <Input
            label="Smallest order (₹)"
            inputMode="decimal"
            {...bind('minAmount')}
            helperText="Leave empty for any order."
          />
        </div>
        <Checkbox
          label="Only for certain courses or bundles"
          checked={form.limited}
          onChange={(e) => set({ limited: e.target.checked })}
        />
        {form.limited && (
          <div className="space-y-4">
            {form.items.length > 0 && (
              <ul className="space-y-2">
                {form.items.map((item) => (
                  <li key={item.id}>
                    <Picked
                      removeLabel={`Take ${item.title} out`}
                      onRemove={() => set({ items: form.items.filter((i) => i.id !== item.id) })}
                    >
                      {item.title}
                    </Picked>
                  </li>
                ))}
              </ul>
            )}
            {(['courses', 'bundles'] as const).map((kind) => (
              <SearchPicker<Priced>
                key={kind}
                label={kind === 'courses' ? 'Add a course' : 'Add a bundle'}
                path={`/admin/${kind}`}
                listKey={kind}
                status="published"
                name={(i) => i.title}
                detail={(i) => formatPrice(i.pricePaise)}
                exclude={form.items.map((i) => i.id)}
                onPick={({ id, title }) => set({ items: [...form.items, { id, title }] })}
              />
            ))}
          </div>
        )}
        <Checkbox
          label="On"
          helperText="Turn a coupon off to stop it at once."
          checked={form.active}
          onChange={(e) => set({ active: e.target.checked })}
        />
      </form>
    </Modal>
  );
}
