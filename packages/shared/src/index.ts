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
