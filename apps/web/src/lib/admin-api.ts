import type { CourseStatus, EnrollmentStatus } from '@jaskron/shared';
import { ApiError, apiClient } from '@/lib/api-client';
import { authErrorMessage } from '@/lib/auth-api';
import type { CONTACT_TOPICS } from '@/lib/contact-api';
import type { CatalogLesson, ContactDetails } from '@/lib/catalog';

export interface AdminCourseRow {
  id: string;
  title: string;
  status: CourseStatus;
  pricePaise: number;
  categoryName: string | null;
  learnerCount: number;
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

export type Category = Option & { courseCount: number };

export interface PlannedPrice {
  id: string;
  pricePaise: number;
  compareAtPaise: number | null;
  startsAt: string;
}

export interface EnrollmentProgress {
  enrollment: AdminEnrollment;
  lastActiveAt: string | null;
  modules: {
    id: string;
    title: string;
    lessons: {
      id: string;
      title: string;
      type: CatalogLesson['type'];
      isRequired: boolean;
      started: boolean;
      completed: boolean;
      completedAt: string | null;
      quizAttempts: number;
      bestScorePct: number | null;
    }[];
  }[];
}

export interface QuizQuestionInput {
  prompt: string;
  options: string[];
  /** The position of the right option. */
  correct: number;
  explanation: string | null;
}

export interface QuizInput {
  passingPct: number;
  durationMin: number | null;
  maxAttempts: number | null;
  questions: QuizQuestionInput[];
}

export interface AssignmentInput {
  instructions: string;
  maxScore: number;
  passingScore: number;
  dueDays: number | null;
}

export interface AdminAssignment {
  lesson: { id: string; title: string; courseId: string; courseTitle: string };
  assignment: AssignmentInput | null;
}

export interface AdminSubmissionRow {
  id: string;
  learner: Learner;
  title: string;
  courseTitle: string;
  submittedAt: string;
  late: boolean;
  status: 'waiting' | 'passed' | 'returned';
  score: number | null;
  maxScore: number;
}

export interface AdminSubmission extends AdminSubmissionRow {
  text: string;
  instructions: string;
  passingScore: number;
  feedback: string | null;
  gradedAt: string | null;
  /** Earlier hand-ins of the same student, newest first. */
  earlier: { id: string; submittedAt: string; score: number | null; feedback: string | null }[];
}

export interface AdminQuiz {
  lesson: { id: string; title: string; courseId: string; courseTitle: string };
  quiz: QuizInput | null;
  results: { attempts: number; learners: number; passed: number };
}

export interface AdminBundleRow {
  id: string;
  title: string;
  status: CourseStatus;
  pricePaise: number;
  courseCount: number;
  unpublishedCount: number;
  soldCount: number;
}

export type BundleCourse = Pick<AdminCourseRow, 'id' | 'title' | 'status' | 'pricePaise'>;

export interface AdminBundle {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  pricePaise: number;
  status: CourseStatus;
  courses: BundleCourse[];
}

export interface BundleDetails {
  title: string;
  slug: string;
  description: string | null;
  pricePaise: number;
  courseIds: string[];
}

export type StudentStatus = 'pending' | 'active' | 'suspended';

export interface AdminStudentRow {
  id: string;
  fullName: string;
  email: string;
  status: StudentStatus;
  createdAt: string;
  lastLoginAt: string | null;
  deletionRequestedAt: string | null;
  courseCount: number;
}

export interface Learner {
  id: string;
  fullName: string;
  email: string;
}

export interface AdminEnrollment {
  id: string;
  source: 'purchase' | 'bundle' | 'admin_grant' | 'free';
  status: EnrollmentStatus;
  enrolledAt: string;
  expiresAt: string | null;
  progressPct: number;
  learner: Learner;
  course: { id: string; title: string; status: CourseStatus };
}

export type OrderStatus =
  | 'created'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export interface AdminOrder {
  id: string;
  number: number;
  status: OrderStatus;
  totalPaise: number;
  razorpayOrderId: string | null;
  createdAt: string;
  learner: Learner;
  items: string[];
  payments: {
    razorpayPaymentId: string;
    method: string | null;
    amountPaise: number;
    capturedAt: string | null;
  }[];
}

export interface PaymentEvent {
  id: string;
  eventId: string;
  eventType: string;
  status: 'received' | 'processed' | 'failed' | 'handled' | 'ignored';
  error: string | null;
  createdAt: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
}

export interface CouponDetails {
  type: 'percent' | 'flat';
  /** Whole percent, or paise off. */
  value: number;
  maxRedemptions: number | null;
  perUserLimit: number;
  validFrom: string | null;
  validTo: string | null;
  minAmountPaise: number | null;
  active: boolean;
}

export interface AdminCoupon extends CouponDetails {
  id: string;
  code: string;
  /** Empty when it works for everything. */
  items: { id: string; title: string }[];
  usedCount: number;
}

export type CouponInput = CouponDetails & { itemIds: string[] };

export interface TimelineRow {
  period: string;
  orders: number;
  revenuePaise: number;
  discountPaise: number;
  enrollments: number;
  newLearners: number;
}

export interface SalesRow {
  id: string;
  type: 'course' | 'bundle';
  title: string;
  orders: number;
  revenuePaise: number;
  discountPaise: number;
}

export interface CourseReportRow {
  id: string;
  title: string;
  purchase: number;
  bundle: number;
  free: number;
  granted: number;
  joined: number;
  completed: number;
}

export interface AnnouncementInput {
  title: string;
  body: string;
  audience: 'all' | 'course' | 'bundle';
  audienceId: string | null;
  sendEmail: boolean;
  /** Null sends it now. */
  publishAt: string | null;
}

export interface AdminAnnouncement extends AnnouncementInput {
  id: string;
  publishAt: string;
  sentAt: string | null;
  audienceTitle: string | null;
  people: number;
  read: number;
  emailed: number;
  emailsWaiting: number;
  emailsNotSent: number;
}

export interface AudienceSize {
  people: number;
  emails: number;
  emailReady: boolean;
}

export interface SessionInput {
  courseId: string;
  title: string;
  startsAt: string;
  durationMin: number;
  joinUrl: string;
}

export interface AdminLiveSession extends SessionInput {
  id: string;
  courseTitle: string;
  status: 'upcoming' | 'past' | 'cancelled';
  learnerCount: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  topic: keyof typeof CONTACT_TOPICS;
  message: string;
  handledAt: string | null;
  createdAt: string;
}

export interface AdminSettings {
  contact: ContactDetails;
  connections: {
    razorpay: 'live' | 'test' | 'off';
    webhookUrl: string;
    email: boolean;
    emailFrom: string;
  };
}

export type AuditMetadata = Record<string, unknown>;

export interface AuditEntry {
  id: string;
  action: string;
  target: string | null;
  metadata: AuditMetadata;
  ip: string | null;
  createdAt: string;
  actor: { fullName: string; email: string } | null;
}

export interface AdminStudent {
  student: Omit<AdminStudentRow, 'courseCount'> & {
    phone: string | null;
    emailVerifiedAt: string | null;
  };
  enrollments: AdminEnrollment[];
  orders: AdminOrder[];
  history: {
    id: string;
    action: string;
    metadata: AuditMetadata;
    createdAt: string;
    actorName: string | null;
    courseTitle: string | null;
  }[];
}

export interface AdminDashboard {
  days: number;
  totals: { learners: number; courses: number; bundles: number; revenuePaise: number };
  period: { newLearners: number; revenuePaise: number };
  enrollmentsPerDay: { day: string; count: number }[];
  enrollmentsPerCourse: { title: string; count: number }[];
  recentOrders: AdminOrder[];
  paymentsToReview: number;
  deletionRequests: number;
  newMessages: number;
  submissionsToGrade: number;
}

const send = <T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object) =>
  apiClient<T>(`/admin${path}`, { method, body: body && JSON.stringify(body) });

const curriculum = (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object) =>
  send<{ modules: AdminModule[] }>(method, path, body).then((res) => res.modules);

export const createCourse = (title: string) =>
  send<{ course: { id: string } }>('POST', '/courses', { title }).then((res) => res.course.id);
/** `expectedPricePaise` is the price the editor started with, so an old page cannot undo a new price. */
export const saveCourse = (id: string, details: CourseDetails, expectedPricePaise: number) =>
  send<{ course: AdminCourse }>('PUT', `/courses/${id}`, { ...details, expectedPricePaise }).then((res) => res.course);
export const setCourseStatus = (id: string, status: CourseStatus) =>
  send<{ course: AdminCourse }>('PUT', `/courses/${id}/status`, { status }).then((res) => res.course);
export const deleteCourse = (id: string) => send<void>('DELETE', `/courses/${id}`);

export const createCategory = (name: string) =>
  send<{ category: Option }>('POST', '/categories', { name }).then((res) => res.category);

export const renameCategory = (id: string, name: string) =>
  send<void>('PUT', `/categories/${id}`, { name });
export const deleteCategory = (id: string) => send<void>('DELETE', `/categories/${id}`);

export type PricedItem = { courseId: string } | { bundleId: string };
export const planPrice = (
  item: PricedItem,
  plan: {
    pricePaise: number;
    compareAtPaise: number | null;
    startsAt: string;
    endsAt: string | null;
  },
) => send<{ changes: PlannedPrice[] }>('POST', '/price-changes', { ...item, ...plan });
export const deletePlannedPrice = (id: string) => send<void>('DELETE', `/price-changes/${id}`);

export const markEventHandled = (id: string, reason: string) =>
  send<void>('PUT', `/payments/events/${id}/handled`, { reason });

export const createModule = (courseId: string, title: string) =>
  curriculum('POST', `/courses/${courseId}/modules`, { title });
export const renameModule = (id: string, title: string) =>
  curriculum('PUT', `/modules/${id}`, { title });
export const deleteModule = (id: string) => curriculum('DELETE', `/modules/${id}`);
export const orderModules = (courseId: string, ids: string[]) =>
  curriculum('PUT', `/courses/${courseId}/modules/order`, { ids });
export const createLesson = (moduleId: string, lesson: LessonInput) =>
  curriculum('POST', `/modules/${moduleId}/lessons`, lesson);
/** With another `moduleId`, the lesson moves to the end of that module. */
export const saveLesson = (id: string, lesson: LessonInput & { moduleId?: string }) =>
  curriculum('PUT', `/lessons/${id}`, lesson);
export const deleteLesson = (id: string) => curriculum('DELETE', `/lessons/${id}`);
export const orderLessons = (moduleId: string, ids: string[]) =>
  curriculum('PUT', `/modules/${moduleId}/lessons/order`, { ids });

export const createBundle = (title: string) =>
  send<{ bundle: { id: string } }>('POST', '/bundles', { title }).then((res) => res.bundle.id);
export const saveBundle = (id: string, details: BundleDetails, expectedPricePaise: number) =>
  send<{ bundle: AdminBundle }>('PUT', `/bundles/${id}`, { ...details, expectedPricePaise }).then((res) => res.bundle);
export const setBundleStatus = (id: string, status: CourseStatus) =>
  send<{ bundle: AdminBundle }>('PUT', `/bundles/${id}/status`, { status }).then((res) => res.bundle);
export const deleteBundle = (id: string) => send<void>('DELETE', `/bundles/${id}`);

export const setStudentStatus = (id: string, status: 'active' | 'suspended', reason: string) =>
  send<void>('PUT', `/students/${id}/status`, { status, reason });
export const sendPasswordReset = (id: string) =>
  send<void>('POST', `/students/${id}/password-reset`);

export const grantAccess = (input: {
  userId: string;
  courseId: string;
  expiresAt: string | null;
  reason: string;
}) => send<void>('POST', '/enrollments', input);
export const changeEnrollment = (
  id: string,
  change:
    | { status: 'active'; expiresAt: string | null; reason: string }
    | { status: 'revoked'; reason: string },
) => send<void>('PUT', `/enrollments/${id}`, change);

export const createCoupon = (input: CouponInput & { code: string }) =>
  send<void>('POST', '/coupons', input);
export const saveCoupon = (id: string, input: CouponInput) =>
  send<void>('PUT', `/coupons/${id}`, input);
export const deleteCoupon = (id: string) => send<void>('DELETE', `/coupons/${id}`);

export const createAnnouncement = (input: AnnouncementInput) =>
  send<{ announcement: AdminAnnouncement }>('POST', '/announcements', input);
export const saveAnnouncement = (id: string, input: AnnouncementInput) =>
  send<{ announcement: AdminAnnouncement }>('PUT', `/announcements/${id}`, input);
export const deleteAnnouncement = (id: string) => send<void>('DELETE', `/announcements/${id}`);

export const saveAssignment = (lessonId: string, input: AssignmentInput) =>
  send<void>('PUT', `/lessons/${lessonId}/assignment`, input);
export const gradeSubmission = (id: string, grade: { score: number; feedback: string | null }) =>
  send<void>('PUT', `/submissions/${id}/grade`, grade);

export const saveQuiz = (lessonId: string, input: QuizInput) =>
  send<void>('PUT', `/lessons/${lessonId}/quiz`, input);

export const createSession = (input: SessionInput) => send<void>('POST', '/live-sessions', input);
export const saveSession = (id: string, input: SessionInput) =>
  send<void>('PUT', `/live-sessions/${id}`, input);
export const cancelSession = (id: string) => send<void>('PUT', `/live-sessions/${id}/cancel`);

export const setMessageHandled = (id: string, handled: boolean) =>
  send<void>('PUT', `/messages/${id}`, { handled });
export const deleteMessage = (id: string) => send<void>('DELETE', `/messages/${id}`);

export const saveContact = (contact: ContactDetails) =>
  send<{ contact: ContactDetails }>('PUT', '/settings', contact).then((res) => res.contact);

export const fieldLabels: Record<string, string> = {
  title: 'Title',
  name: 'Name',
  slug: 'Web address',
  summary: 'Summary',
  description: 'Description',
  language: 'Language',
  outcomes: 'What learners will learn',
  requirements: 'Requirements',
  pricePaise: 'Price',
  startsAt: 'Starts',
  endsAt: 'Ends',
  compareAtPaise: 'Price before discount',
  accessDays: 'Days of access',
  durationSec: 'Length',
  body: 'Text',
  courseIds: 'Courses',
  courses: 'Courses',
  reason: 'Reason',
  expiresAt: 'Access ends',
  code: 'Code',
  type: 'Kind of discount',
  value: 'Discount',
  maxRedemptions: 'Total uses',
  perUserLimit: 'Uses per student',
  validFrom: 'First day',
  validTo: 'Last day',
  minAmountPaise: 'Smallest order',
  itemIds: 'Courses and bundles',
  active: 'On or off',
  audience: 'Who gets it',
  audienceId: 'Course or bundle',
  courseId: 'Course',
  durationMin: 'Length',
  joinUrl: 'Meeting link',
  questions: 'Questions',
  instructions: 'Task',
  maxScore: 'Highest score',
  passingScore: 'Score to pass',
  dueDays: 'Days to finish',
  score: 'Score',
  feedback: 'Feedback',
  passingPct: 'Score to pass',
  maxAttempts: 'Attempts',
  sendEmail: 'Email',
  publishAt: 'Time',
  supportEmail: 'Support email',
  supportPhone: 'Support phone',
  supportHours: 'Working hours',
  address: 'Office address',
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
