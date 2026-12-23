import { formatInrFromPaise, formatIstDateTime } from '@jaskron/shared';
import { fieldLabels, type AuditMetadata } from '@/lib/admin-api';
import { formatDate } from '@/lib/catalog-format';

const ACTIONS: Record<string, string> = {
  'user.two_step_login_on': 'Two-step login turned on',
  'user.two_step_login_off': 'Two-step login turned off',
  'user.two_step_login_reset': 'Two-step login reset on the server',
  'enrollment.granted': 'Access given',
  'enrollment.revoked': 'Access removed',
  'enrollment.restored': 'Access restored',
  'enrollment.end_changed': 'End of access changed',
};

/** "course.published" as "Course published". */
export function auditAction(action: string): string {
  if (ACTIONS[action]) return ACTIONS[action];
  const words = action.replace(/^user\b/, 'student').replace(/[._]/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Reads `{ from, to }`, or a single value, as text. */
function change<T>(value: unknown, show: (v: T) => string): string {
  if (typeof value === 'object' && value !== null && 'from' in value && 'to' in value) {
    return `${show(value.from as T)} to ${show(value.to as T)}`;
  }
  return show(value as T);
}

type Discount = { type: string; value: number };
export const formatDiscount = ({ type, value }: Discount) =>
  type === 'percent' ? `${value}%` : formatInrFromPaise(value);

/** The parts of an entry worth reading. The rest are ids. */
export function auditDetails(metadata: AuditMetadata): string[] {
  const { reason, changed, from, pricePaise, expiresAt, discount, startsAt, endsAt, score } = metadata;
  const details: string[] = [];
  if (typeof reason === 'string') details.push(`Reason: ${reason}`);
  if (typeof from === 'string') details.push(`Was ${from}`);
  if (Array.isArray(changed)) {
    const names = changed.map((field) => fieldLabels[String(field)] ?? String(field));
    details.push(`Changed: ${names.join(', ')}`);
  }
  if (pricePaise !== undefined) details.push(`Price: ${change<number>(pricePaise, formatInrFromPaise)}`);
  if (score !== undefined) details.push(`Score: ${change<number>(score, String)}`);
  if (typeof startsAt === 'string') details.push(`Starts: ${formatIstDateTime(startsAt)}`);
  if (typeof endsAt === 'string') details.push(`Ends: ${formatIstDateTime(endsAt)}`);
  if (discount !== undefined) details.push(`Discount: ${change<Discount>(discount, formatDiscount)}`);
  if (expiresAt !== undefined) {
    details.push(
      `Access ends: ${change<string | null>(expiresAt, (v) => (v ? formatDate(v) : 'never'))}`,
    );
  }
  return details;
}
