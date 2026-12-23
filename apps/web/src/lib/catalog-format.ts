import { formatInrFromPaise } from '@jaskron/shared';

export const formatPrice = (paise: number) => (paise === 0 ? 'Free' : formatInrFromPaise(paise));

/** Total length, such as "18h 30m" or "45m". Empty when there is nothing to show yet. */
export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '';
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`;
}

/** One lesson's length, such as "14:20". */
export function formatLessonLength(seconds: number): string {
  if (seconds <= 0) return '';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** What the included courses cost when bought one by one. */
export const individualTotal = (courses: { pricePaise: number }[]) =>
  courses.reduce((sum, c) => sum + c.pricePaise, 0);

/** Month and year in India, such as "December 2026". */
export const formatMonth = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));

/** A day in India, such as "5 Jan 2027". */
export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(
    new Date(iso),
  );

/** "2026-12-23" as "23 Dec". */
export const dayLabel = (day: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
