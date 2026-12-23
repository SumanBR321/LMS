import { apiClient } from '@/lib/api-client';
import type { CatalogLesson } from '@/lib/catalog';

export interface CourseProgress {
  /** Required lessons only; optional ones do not count towards finishing. */
  totalLessons: number;
  completedLessons: number;
  progressPct: number;
  learnedSec: number;
  resumeLesson: { id: string; title: string; moduleTitle: string } | null;
}

export interface MyCourse extends CourseProgress {
  id: string;
  enrolledAt: string;
  expiresAt: string | null;
  completed: boolean;
  /** False when access has ended or the course is no longer available. */
  canLearn: boolean;
  course: {
    id: string;
    slug: string;
    title: string;
    category: { name: string; slug: string } | null;
    instructorName: string | null;
  };
}

export interface LiveSession {
  id: string;
  title: string;
  startsAt: string;
  durationMin: number;
  joinUrl: string;
  isLive: boolean;
  courseTitle: string;
  instructorName: string | null;
}

export interface Dashboard {
  stats: { enrolled: number; completed: number; progressPct: number; pendingAssignments: number };
  enrollments: MyCourse[];
  nextSession: LiveSession | null;
  notifications: Pick<Notification, 'id' | 'title' | 'body' | 'createdAt'>[];
}

export interface Notification {
  id: string;
  title: string;
  body: string | null;
  /** A page of this website that belongs to it. */
  link: string | null;
  linkLabel: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface PlayerLesson {
  id: string;
  title: string;
  type: CatalogLesson['type'];
  durationSec: number;
  isRequired: boolean;
  body: string | null;
  completed: boolean;
}

export interface PlayerCourse {
  course: {
    id: string;
    slug: string;
    title: string;
    modules: { id: string; title: string; lessons: PlayerLesson[] }[];
  };
  progress: CourseProgress;
}

export interface MyCertificate {
  id: string;
  certificateNo: string;
  verificationCode: string;
  issuedAt: string;
  course: { title: string; slug: string };
}

export const joinFreeCourse = (courseId: string) =>
  apiClient<void>(`/courses/${courseId}/enroll`, { method: 'POST' });

export const fetchMyCourses = () =>
  apiClient<{ enrollments: MyCourse[] }>('/me/enrollments').then((res) => res.enrollments);

export const completeLesson = (lessonId: string) =>
  apiClient<{ progress: CourseProgress }>(`/lessons/${lessonId}/complete`, {
    method: 'POST',
  }).then((res) => res.progress);

export const markRead = (id: string) =>
  apiClient<void>(`/me/notifications/${id}/read`, { method: 'PUT' });
export const markAllRead = () => apiClient<void>('/me/notifications/read', { method: 'PUT' });

/** Where to continue a course. Without lessons yet, the course page explains that. */
export const resumePath = ({ course, resumeLesson }: Pick<MyCourse, 'course' | 'resumeLesson'>) =>
  resumeLesson ? `/learn/${course.slug}/lessons/${resumeLesson.id}` : `/learn/${course.slug}`;
