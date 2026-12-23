export const USER_ROLES = ['learner', 'admin', 'instructor', 'finance'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const COURSE_STATUSES = ['draft', 'published', 'archived'] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

export const ENROLLMENT_STATUSES = [
  'active',
  'suspended',
  'revoked',
  'expired',
  'completed',
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

/** Format integer paise to INR currency string (e.g., 499900 -> ₹4,999.00) */
export function formatInrFromPaise(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

/** The number people see for an order, such as JL-000123. */
export const formatOrderNumber = (number: number) => `JL-${String(number).padStart(6, '0')}`;

/** Format an ISO-8601 UTC timestamp for display in IST (Asia/Kolkata). */
export function formatIstDateTime(isoUtc: string | Date): string {
  const date = typeof isoUtc === 'string' ? new Date(isoUtc) : isoUtc;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Rows as a CSV file for Excel or Google Sheets. Text that a spreadsheet would run as a formula is
 * defused with a leading apostrophe (SECURITY-RULES.md F-10).
 */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    if (typeof value === 'number') return String(value);
    const safe = /^\s*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  // The first character tells Excel that the file is UTF-8.
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}
