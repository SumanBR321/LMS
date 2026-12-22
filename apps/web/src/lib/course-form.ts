import type { AdminCourse, CourseDetails } from '@/lib/admin-api';

/** The editor's inputs. Numbers and lists stay text while they are being typed. */
export interface CourseForm {
  title: string;
  slug: string;
  summary: string;
  description: string;
  categoryId: string;
  instructorId: string;
  level: string;
  language: string;
  outcomes: string;
  requirements: string;
  price: string;
  compareAt: string;
  certificateEnabled: boolean;
  accessDays: string;
}

/** "4999" or "4,999.50" rupees as whole paise. Works on digits, so nothing is lost to rounding. */
export function parseRupees(text: string): number | null {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(text.trim().replace(/,/g, ''));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export const formatRupees = (paise: number) =>
  paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);

/** "14:20", or "14" for whole minutes, as seconds. Empty means not known yet. */
export function parseLength(text: string): number | null {
  if (!text.trim()) return 0;
  const match = /^(\d{1,4})(?::([0-5]\d))?$/.exec(text.trim());
  return match ? Number(match[1]) * 60 + Number(match[2] ?? 0) : null;
}

const toLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

export const toForm = (course: AdminCourse): CourseForm => ({
  title: course.title,
  slug: course.slug,
  summary: course.summary ?? '',
  description: course.description ?? '',
  categoryId: course.categoryId ?? '',
  instructorId: course.instructorId ?? '',
  level: course.level,
  language: course.language,
  outcomes: course.outcomes.join('\n'),
  requirements: course.requirements.join('\n'),
  price: formatRupees(course.pricePaise),
  compareAt: course.compareAtPaise === null ? '' : formatRupees(course.compareAtPaise),
  certificateEnabled: course.certificateEnabled,
  accessDays: course.accessDays === null ? '' : String(course.accessDays),
});

/** Returns the details to save, or what is wrong with them. The API checks everything again. */
export function fromForm(form: CourseForm): { details: CourseDetails } | { problem: string } {
  const pricePaise = parseRupees(form.price);
  if (pricePaise === null) return { problem: 'Enter the price in rupees, such as 4999. Use 0 for a free course.' };
  const compareAtPaise = form.compareAt.trim() ? parseRupees(form.compareAt) : null;
  if (form.compareAt.trim() && compareAtPaise === null) {
    return { problem: 'Enter the price before discount in rupees, or leave it empty.' };
  }
  if (compareAtPaise !== null && compareAtPaise <= pricePaise) {
    return { problem: 'The price before discount must be higher than the price.' };
  }
  const days = form.accessDays.trim();
  if (days && !/^[1-9]\d{0,3}$/.test(days)) {
    return { problem: 'Enter the days of access as a whole number, or leave it empty.' };
  }
  return {
    details: {
      title: form.title,
      slug: form.slug,
      summary: form.summary,
      description: form.description,
      categoryId: form.categoryId || null,
      instructorId: form.instructorId || null,
      level: form.level,
      language: form.language,
      outcomes: toLines(form.outcomes),
      requirements: toLines(form.requirements),
      pricePaise,
      compareAtPaise,
      certificateEnabled: form.certificateEnabled,
      accessDays: days ? Number(days) : null,
    },
  };
}
