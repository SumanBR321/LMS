import { Badge, type BadgeVariant } from '@/components/ui/Badge';

const styles = {
  course: {
    draft: ['neutral', 'Draft'],
    published: ['success', 'Published'],
    archived: ['warning', 'Archived'],
  },
  student: {
    pending: ['neutral', 'Email not verified'],
    active: ['success', 'Active'],
    suspended: ['danger', 'Suspended'],
  },
  enrollment: {
    active: ['success', 'Active'],
    completed: ['info', 'Completed'],
    expired: ['neutral', 'Expired'],
    suspended: ['danger', 'Suspended'],
    revoked: ['danger', 'Removed'],
  },
  order: {
    created: ['neutral', 'Not paid'],
    pending: ['warning', 'Confirming'],
    paid: ['success', 'Paid'],
    failed: ['danger', 'Failed'],
    refunded: ['neutral', 'Refunded'],
    partially_refunded: ['neutral', 'Partly refunded'],
  },
  coupon: {
    active: ['success', 'Active'],
    scheduled: ['info', 'Not started'],
    used_up: ['warning', 'Used up'],
    ended: ['neutral', 'Ended'],
    off: ['neutral', 'Off'],
  },
  announcement: {
    scheduled: ['info', 'Scheduled'],
    sent: ['success', 'Sent'],
  },
  submission: {
    waiting: ['warning', 'To grade'],
    passed: ['success', 'Passed'],
    returned: ['neutral', 'Not passed'],
  },
  session: {
    upcoming: ['info', 'Upcoming'],
    past: ['neutral', 'Over'],
    cancelled: ['danger', 'Cancelled'],
  },
  message: {
    new: ['warning', 'New'],
    handled: ['success', 'Handled'],
  },
  event: {
    received: ['warning', 'Waiting'],
    processed: ['success', 'Applied'],
    ignored: ['neutral', 'Not needed'],
    failed: ['danger', 'Needs review'],
    handled: ['neutral', 'Reviewed'],
  },
} satisfies Record<string, Record<string, [BadgeVariant, string]>>;

type Kinds = typeof styles;

/** Statuses in one set of words and colours. Learners see the order ones too. */
export function StatusBadge<K extends keyof Kinds>({
  kind,
  status,
}: {
  kind: K;
  status: keyof Kinds[K] & string;
}) {
  const [variant, label] = (styles[kind] as Record<string, [BadgeVariant, string]>)[status];
  return (
    <Badge variant={variant} className="whitespace-nowrap">
      {label}
    </Badge>
  );
}

/** "All statuses" and then every status, for a list filter. */
export const statusOptions = (kind: keyof Kinds): [string, string][] => [
  ['', 'All statuses'],
  ...Object.entries(styles[kind] as Record<string, [BadgeVariant, string]>).map(
    ([value, [, label]]): [string, string] => [value, label],
  ),
];
