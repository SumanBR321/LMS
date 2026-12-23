import { cacheLife } from 'next/cache';
import { connection } from 'next/server';

/** Reads the public catalog on the server, so course pages work for search engines too. */

export interface CourseCardData {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  level: string;
  language: string;
  category: { name: string; slug: string } | null;
  instructorName: string | null;
  pricePaise: number;
  compareAtPaise: number | null;
  durationSec: number;
  isNew: boolean;
}

export interface CatalogLesson {
  id: string;
  title: string;
  type: 'video' | 'document' | 'text' | 'quiz' | 'assignment';
  isFreePreview: boolean;
  durationSec: number;
}

export interface CatalogModule {
  id: string;
  title: string;
  lessons: CatalogLesson[];
}

export interface CourseDetail extends CourseCardData {
  description: string | null;
  outcomes: string[];
  requirements: string[];
  certificateEnabled: boolean;
  /** `null` means access never ends. */
  accessDays: number | null;
  updatedAt: string;
  materialCount: number;
  modules: CatalogModule[];
  bundles: { slug: string; title: string; description: string | null; pricePaise: number }[];
}

export interface BundleData {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  pricePaise: number;
  courses: CourseCardData[];
}

export interface CategoryData {
  id: string;
  name: string;
  slug: string;
  courseCount: number;
}

export interface CoursePage {
  courses: CourseCardData[];
  total: number;
  page: number;
  pageSize: number;
}

/** Shown on the contact page. Administrators fill these in under Settings. */
export interface ContactDetails {
  supportEmail: string | null;
  supportPhone: string | null;
  supportHours: string | null;
  address: string | null;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/** Returns null for a 404. Catalog changes show on the website within five minutes. */
async function fetchCached<T>(path: string): Promise<T | null> {
  'use cache';
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  const res = await fetch(`${API_BASE}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Catalog request ${path} failed with status ${res.status}`);
  return (await res.json()) as T;
}

async function fetchCatalog<T>(path: string): Promise<T | null> {
  // Wait for a real visitor, so building the website does not need a running API.
  await connection();
  return fetchCached<T>(path);
}

export async function getCourses(query: string): Promise<CoursePage> {
  const page = await fetchCatalog<CoursePage>(`/courses${query ? `?${query}` : ''}`);
  return page ?? { courses: [], total: 0, page: 1, pageSize: 1 };
}

export async function getAllCourses(): Promise<CourseCardData[]> {
  const courses: CourseCardData[] = [];
  for (let page = 1; ; page++) {
    const result = await getCourses(`sort=newest&pageSize=48&page=${page}`);
    courses.push(...result.courses);
    if (result.courses.length === 0 || courses.length >= result.total) return courses;
  }
}

export async function getCourse(slug: string): Promise<CourseDetail | null> {
  const data = await fetchCatalog<{ course: CourseDetail }>(`/courses/${encodeURIComponent(slug)}`);
  return data?.course ?? null;
}

export async function getCategories(): Promise<CategoryData[]> {
  return (await fetchCatalog<{ categories: CategoryData[] }>('/categories'))?.categories ?? [];
}

export async function getContactDetails(): Promise<ContactDetails | null> {
  return (await fetchCatalog<{ contact: ContactDetails }>('/contact-details'))?.contact ?? null;
}

export async function getBundles(): Promise<BundleData[]> {
  return (await fetchCatalog<{ bundles: BundleData[] }>('/bundles'))?.bundles ?? [];
}

export async function getBundle(slug: string): Promise<BundleData | null> {
  const data = await fetchCatalog<{ bundle: BundleData }>(`/bundles/${encodeURIComponent(slug)}`);
  return data?.bundle ?? null;
}
