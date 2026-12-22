import type { CourseStatus } from '@jaskron/shared';
import { ApiError, apiClient } from '@/lib/api-client';
import { authErrorMessage } from '@/lib/auth-api';
import type { CatalogLesson } from '@/lib/catalog';

export interface AdminCourseRow {
  id: string;
  title: string;
  status: CourseStatus;
  pricePaise: number;
  categoryName: string | null;
  learnerCount: number;
}

export interface AdminCoursePage {
  courses: AdminCourseRow[];
  total: number;
  page: number;
  pageSize: number;
}

/** The fields the editor saves together. */
export interface CourseDetails {
  title: string;
  slug: string;
  summary: string | null;
  description: string | null;
  categoryId: string | null;
  instructorId: string | null;
  level: string;
  language: string;
  outcomes: string[];
  requirements: string[];
  pricePaise: number;
  compareAtPaise: number | null;
  certificateEnabled: boolean;
  accessDays: number | null;
}

export interface LessonInput {
  title: string;
  type: CatalogLesson['type'];
  durationSec: number;
  isFreePreview: boolean;
  isRequired: boolean;
  body: string | null;
}

export type AdminLesson = LessonInput & { id: string };

export interface AdminModule {
  id: string;
  title: string;
  lessons: AdminLesson[];
}

export interface AdminCourse extends CourseDetails {
  id: string;
  status: CourseStatus;
  updatedAt: string;
  learnerCount: number;
}

export interface Option {
  id: string;
  name: string;
}

const send = <T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object) =>
  apiClient<T>(`/admin${path}`, { method, body: body && JSON.stringify(body) });

const curriculum = (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object) =>
  send<{ modules: AdminModule[] }>(method, path, body).then((res) => res.modules);

export const createCourse = (title: string) =>
  send<{ course: { id: string } }>('POST', '/courses', { title }).then((res) => res.course.id);
export const saveCourse = (id: string, details: CourseDetails) =>
  send<{ course: AdminCourse }>('PUT', `/courses/${id}`, details).then((res) => res.course);
export const setCourseStatus = (id: string, status: CourseStatus) =>
  send<{ course: AdminCourse }>('PUT', `/courses/${id}/status`, { status }).then((res) => res.course);
export const deleteCourse = (id: string) => send<void>('DELETE', `/courses/${id}`);

export const createCategory = (name: string) =>
  send<{ category: Option }>('POST', '/categories', { name }).then((res) => res.category);

export const createModule = (courseId: string, title: string) =>
  curriculum('POST', `/courses/${courseId}/modules`, { title });
export const renameModule = (id: string, title: string) =>
  curriculum('PUT', `/modules/${id}`, { title });
export const deleteModule = (id: string) => curriculum('DELETE', `/modules/${id}`);
export const orderModules = (courseId: string, ids: string[]) =>
  curriculum('PUT', `/courses/${courseId}/modules/order`, { ids });
export const createLesson = (moduleId: string, lesson: LessonInput) =>
  curriculum('POST', `/modules/${moduleId}/lessons`, lesson);
export const saveLesson = (id: string, lesson: LessonInput) =>
  curriculum('PUT', `/lessons/${id}`, lesson);
export const deleteLesson = (id: string) => curriculum('DELETE', `/lessons/${id}`);
export const orderLessons = (moduleId: string, ids: string[]) =>
  curriculum('PUT', `/modules/${moduleId}/lessons/order`, { ids });

const fieldLabels: Record<string, string> = {
  title: 'Title',
  name: 'Name',
  slug: 'Web address',
  summary: 'Summary',
  description: 'Description',
  language: 'Language',
  outcomes: 'What learners will learn',
  requirements: 'Requirements',
  pricePaise: 'Price',
  compareAtPaise: 'Price before discount',
  accessDays: 'Days of access',
  durationSec: 'Length',
  body: 'Lesson text',
};

/** Names the fields the API refused, so an administrator knows what to correct. */
export function adminErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.code === 'VALIDATION_ERROR' && err.details) {
    const problems = Object.entries(err.details as Record<string, string[] | undefined>)
      .filter(([, messages]) => messages?.length)
      .map(([field, messages]) => `${fieldLabels[field] ?? field}: ${messages![0]}`);
    if (problems.length > 0) return problems.join('. ');
  }
  return authErrorMessage(err);
}
