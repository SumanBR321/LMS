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
  /** True when the questions of a quiz, or the task of an assignment, have been written. */
  hasTask: boolean;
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

export interface QuizOverview {
  questionCount: number;
  passingPct: number;
  durationMin: number | null;
  maxAttempts: number | null;
  /** Null when there is no limit. */
  attemptsLeft: number | null;
  /** There is an attempt that can be continued. */
  inProgress: boolean;
  passed: boolean;
  /** Finished attempts, newest first. */
  attempts: { id: string; submittedAt: string; scorePct: number; passed: boolean }[];
}

export interface OpenAttempt {
  id: string;
  finished: false;
  /** Null when there is no time limit. */
  secondsLeft: number | null;
  answers: (number | null)[];
  questions: { prompt: string; options: string[] }[];
}

export interface FinishedAttempt {
  id: string;
  finished: true;
  scorePct: number;
  correctCount: number;
  passed: boolean;
  passingPct: number;
  submittedAt: string;
  questions: {
    prompt: string;
    options: string[];
    chosen: number | null;
    right: boolean;
    /** Null while the learner can still try again. */
    correct: number | null;
    explanation: string | null;
  }[];
}

export type QuizAttempt = OpenAttempt | FinishedAttempt;

export interface MyQuiz {
  lessonId: string;
  title: string;
  course: { title: string; slug: string };
  overview: QuizOverview;
}

const attempt = (method: 'GET' | 'POST', path: string, body?: object) =>
  apiClient<{ attempt: QuizAttempt }>(path, { method, body: body && JSON.stringify(body) }).then(
    (res) => res.attempt,
  );
/** Starts an attempt, or continues the open one. */
export const startQuiz = (lessonId: string) => attempt('POST', `/lessons/${lessonId}/quiz/attempts`);
export const fetchAttempt = (id: string) => attempt('GET', `/quiz-attempts/${id}`);
export const submitQuiz = (id: string, answers: (number | null)[]) =>
  attempt('POST', `/quiz-attempts/${id}/submit`, { answers });
export const saveAnswers = (id: string, answers: (number | null)[]) =>
  apiClient<void>(`/quiz-attempts/${id}/answers`, {
    method: 'PUT',
    body: JSON.stringify({ answers }),
  });

export interface MySubmission {
  id: string;
  text: string;
  submittedAt: string;
  late: boolean;
  /** The rest is empty until it is graded. */
  gradedAt: string | null;
  score: number | null;
  maxScore: number | null;
  passed: boolean | null;
  feedback: string | null;
}

export interface MyAssignment {
  instructions: string;
  maxScore: number;
  passingScore: number;
  dueAt: string | null;
  status: 'open' | 'waiting' | 'passed' | 'returned';
  draft: string | null;
  /** Newest first. */
  submissions: MySubmission[];
}

export interface AssignmentRow {
  lessonId: string;
  title: string;
  course: { title: string; slug: string };
  assignment: Pick<MyAssignment, 'dueAt' | 'status'> & { score: number | null; maxScore: number };
}

export const saveDraft = (lessonId: string, text: string) =>
  apiClient<void>(`/lessons/${lessonId}/assignment/draft`, {
    method: 'PUT',
    body: JSON.stringify({ text }),
  });
export const submitAssignment = (lessonId: string, text: string) =>
  apiClient<{ assignment: MyAssignment }>(`/lessons/${lessonId}/assignment/submissions`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  }).then((res) => res.assignment);

export const markRead = (id: string) =>
  apiClient<void>(`/me/notifications/${id}/read`, { method: 'PUT' });
export const markAllRead = () => apiClient<void>('/me/notifications/read', { method: 'PUT' });

/** Where to continue a course. Without lessons yet, the course page explains that. */
export const resumePath = ({ course, resumeLesson }: Pick<MyCourse, 'course' | 'resumeLesson'>) =>
  resumeLesson ? `/learn/${course.slug}/lessons/${resumeLesson.id}` : `/learn/${course.slug}`;
