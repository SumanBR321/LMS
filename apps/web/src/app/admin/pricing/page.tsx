'use client';

import * as React from 'react';
import { Plus, Tag } from 'lucide-react';
import { formatInrFromPaise } from '@jaskron/shared';
import { CouponDialog } from '@/components/admin/CouponDialog';
import { ListView, type Column } from '@/components/admin/ListView';
import { Notice, PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { FormAlert } from '@/components/auth/FormAlert';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Feedback';
import { adminErrorMessage, deleteCoupon, type AdminCoupon } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { formatDiscount } from '@/lib/audit-format';
import { formatDate } from '@/lib/catalog-format';
import { useList } from '@/lib/use-list';

function couponStatus(c: AdminCoupon) {
  const now = Date.now();
  if (!c.active) return 'off';
  if (c.validTo && Date.parse(c.validTo) < now) return 'ended';
  if (c.maxRedemptions !== null && c.usedCount >= c.maxRedemptions) return 'used_up';
  if (c.validFrom && Date.parse(c.validFrom) > now) return 'scheduled';
  return 'active';
}

type Dialog = { kind: 'new' } | { kind: 'edit' | 'delete'; coupon: AdminCoupon } | null;

const columns = (open: (dialog: Dialog) => void): Column<AdminCoupon>[] => [
  {
    header: 'Code',
    cell: (c) => (
      <>
        <span className="block font-mono text-xs font-semibold text-[var(--text-heading)]">
          {c.code}
        </span>
        <span className="block text-xs">
          {c.items.length > 0 ? c.items.map((i) => i.title).join(', ') : 'All courses and bundles'}
        </span>
      </>
    ),
  },
  {
    header: 'Discount',
    cell: (c) => (
      <>
        <span className="block font-medium text-[var(--text-heading)]">{formatDiscount(c)}</span>
        {c.minAmountPaise ? (
          <span className="block text-xs">from {formatInrFromPaise(c.minAmountPaise)}</span>
        ) : null}
      </>
    ),
  },
  {
    header: 'Used',
    right: true,
    cell: (c) => (c.maxRedemptions === null ? c.usedCount : `${c.usedCount} of ${c.maxRedemptions}`),
  },
  {
    header: 'Status',
    nowrap: true,
    cell: (c) => (
      <>
        <StatusBadge kind="coupon" status={couponStatus(c)} />
        {couponStatus(c) === 'scheduled' && (
          <span className="mt-1 block text-xs">From {formatDate(c.validFrom!)}</span>
        )}
        {c.validTo && <span className="mt-1 block text-xs">Until {formatDate(c.validTo)}</span>}
      </>
    ),
  },
  {
    header: 'Actions',
    right: true,
    cell: (coupon) => (
      <span className="inline-flex flex-col gap-2 xl:flex-row">
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Edit ${coupon.code}`}
          onClick={() => open({ kind: 'edit', coupon })}
        >
          Edit
        </Button>
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Delete ${coupon.code}`}
          onClick={() => open({ kind: 'delete', coupon })}
        >
          Delete
        </Button>
      </span>
    ),
  },
];

export default function AdminCouponsPage() {
  const list = useList<AdminCoupon>('/admin/coupons', 'coupons');
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const open = (next: Dialog) => {
    setNotice(null);
    setProblem(null);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const done = (message: string) => {
    close();
    setNotice(message);
    list.reload();
  };

  const remove = async (coupon: AdminCoupon) => {
    setDeleting(true);
    try {
      await deleteCoupon(coupon.id);
      done(`${coupon.code} is deleted.`);
    } catch (err) {
      setProblem(adminErrorMessage(err));
      close();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell title="Coupons" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader
          title="Coupons"
          description="Discount codes for checkout. Set normal prices in the course or bundle."
          action={
            <Button
              variant="primary"
              size="md"
              leadingIcon={<Plus className="h-4 w-4" />}
              onClick={() => open({ kind: 'new' })}
            >
              Create Coupon
            </Button>
          }
        />
        {problem && <FormAlert message={problem} className="" />}
        {notice && <Notice>{notice}</Notice>}
        <ListView
          list={list}
          columns={columns(open)}
          search="Search codes"
          empty={{
            icon: <Tag className="h-8 w-8" aria-hidden="true" />,
            title: 'No coupons yet',
            description: 'Create one to offer a discount.',
          }}
        />
      </div>
      {dialog?.kind === 'new' && <CouponDialog coupon={null} onClose={close} onDone={done} />}
      {dialog?.kind === 'edit' && (
        <CouponDialog coupon={dialog.coupon} onClose={close} onDone={done} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          open
          title={`Delete ${dialog.coupon.code}?`}
          description="Nobody will be able to use it. This cannot be undone. Coupons that are part of an order can only be turned off."
          confirmLabel="Delete"
          destructive
          loading={deleting}
          onCancel={close}
          onConfirm={() => void remove(dialog.coupon)}
        />
      )}
    </DashboardShell>
  );
}
