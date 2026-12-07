export interface EnrolledCourse {
  slug: string;
  title: string;
  category: string;
  instructor: string;
  totalLessons: number;
  completedLessons: number;
  progressPct: number;
  lastLessonId: string;
  lastLessonTitle: string;
  lastModuleTitle: string;
  hoursLearned: number;
  status: 'in_progress' | 'completed';
}

export interface PlayerLesson {
  id: string;
  moduleTitle: string;
  title: string;
  type: 'video' | 'document' | 'text' | 'quiz' | 'assignment';
  duration: string;
  completed: boolean;
  summary: string;
  materials: { id: string; title: string; size: string; type: string }[];
}

export interface AssignmentItem {
  id: string;
  courseTitle: string;
  title: string;
  dueDate: string;
  status: 'not_started' | 'submitted' | 'under_review' | 'graded';
  score?: string;
  feedback?: string;
  instructions: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AssessmentItem {
  id: string;
  courseTitle: string;
  title: string;
  durationMin: number;
  status: 'available' | 'completed';
  scorePct?: number;
  questions: QuizQuestion[];
}

export interface CertificateItem {
  id: string;
  courseTitle: string;
  certificateNo: string;
  verificationCode: string;
  issuedAt: string;
}

export const ENROLLED_COURSES: EnrolledCourse[] = [
  {
    slug: 'cybersecurity-ethical-hacking',
    title: 'Cybersecurity & Ethical Hacking',
    category: 'Cybersecurity',
    instructor: 'Dr. Arun Kumar B R',
    totalLessons: 9,
    completedLessons: 5,
    progressPct: 56,
    lastLessonId: 'l7',
    lastLessonTitle: 'Authentication, sessions, and IDOR flaws',
    lastModuleTitle: 'Module 3 · Web Application Security',
    hoursLearned: 9.5,
    status: 'in_progress',
  },
  {
    slug: 'ai-ml-fundamentals',
    title: 'AI & Machine Learning Fundamentals',
    category: 'AI / ML',
    instructor: 'Farah Iqbal',
    totalLessons: 5,
    completedLessons: 5,
    progressPct: 100,
    lastLessonId: 'l14',
    lastLessonTitle: 'Model Evaluation Quiz',
    lastModuleTitle: 'Module 2 · Core Supervised Algorithms',
    hoursLearned: 14,
    status: 'completed',
  },
  {
    slug: 'data-analyst-power-bi',
    title: 'Data Analyst & Power BI',
    category: 'Data Analyst',
    instructor: 'Daniel Chen',
    totalLessons: 4,
    completedLessons: 1,
    progressPct: 25,
    lastLessonId: 'l16',
    lastLessonTitle: 'Aggregations, CTEs, and window functions',
    lastModuleTitle: 'Module 1 · SQL for Data Analysis',
    hoursLearned: 3.2,
    status: 'in_progress',
  },
];

export const COURSE_PLAYER_LESSONS: Record<string, PlayerLesson[]> = {
  'cybersecurity-ethical-hacking': [
    {
      id: 'l1',
      moduleTitle: 'Module 1 · Security Foundations & Lab Setup',
      title: 'Course overview and threat modeling mindset',
      type: 'video',
      duration: '14:20',
      completed: true,
      summary: 'Learn how to frame assets, trust boundaries, and realistic attacker paths before testing.',
      materials: [{ id: 'm1', title: 'Threat-Modeling-Worksheet.pdf', size: '420 KB', type: 'PDF' }],
    },
    {
      id: 'l2',
      moduleTitle: 'Module 1 · Security Foundations & Lab Setup',
      title: 'Setting up an isolated lab environment',
      type: 'video',
      duration: '24:10',
      completed: true,
      summary: 'Configure local virtualized lab networks safely without exposing host services.',
      materials: [{ id: 'm2', title: 'Lab-Setup-Guide.pdf', size: '1.1 MB', type: 'PDF' }],
    },
    {
      id: 'l4',
      moduleTitle: 'Module 2 · Network Reconnaissance & Enumeration',
      title: 'TCP/IP packet flow and service discovery',
      type: 'video',
      duration: '32:00',
      completed: true,
      summary: 'Understand three-way handshakes, port states, and banner grabbing.',
      materials: [],
    },
    {
      id: 'l7',
      moduleTitle: 'Module 3 · Web Application Security',
      title: 'Authentication, sessions, and IDOR flaws',
      type: 'video',
      duration: '38:15',
      completed: false,
      summary: 'Audit cookie flags, session rotation, and object-level authorization checks across REST APIs.',
      materials: [
        { id: 'm3', title: 'Auth-IDOR-Checklist.pdf', size: '680 KB', type: 'PDF' },
        { id: 'm4', title: 'Session-Test-Cases.xlsx', size: '240 KB', type: 'XLSX' },
      ],
    },
    {
      id: 'l8',
      moduleTitle: 'Module 3 · Web Application Security',
      title: 'SQL injection & input validation patterns',
      type: 'video',
      duration: '41:30',
      completed: false,
      summary: 'Compare parameterized queries vs unsafe string concatenation with practical remediation.',
      materials: [{ id: 'm5', title: 'SQLi-Prevention-Notes.pdf', size: '510 KB', type: 'PDF' }],
    },
  ],
};

export const UPCOMING_LIVE_SESSIONS = [
  {
    id: 'ls-1',
    title: 'Network Security – Deep Dive',
    courseTitle: 'Cybersecurity & Ethical Hacking',
    instructor: 'Dr. Arun Kumar B R',
    day: '28',
    month: 'NOV',
    time: '2:00 PM IST',
    status: 'live' as const,
    joinUrl: 'https://meet.google.com',
  },
  {
    id: 'ls-2',
    title: 'DAX Patterns Q&A Workshop',
    courseTitle: 'Data Analyst & Power BI',
    instructor: 'Daniel Chen',
    day: '02',
    month: 'DEC',
    time: '6:30 PM IST',
    status: 'upcoming' as const,
    joinUrl: 'https://meet.google.com',
  },
];

export const ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'asg-1',
    courseTitle: 'Cybersecurity & Ethical Hacking',
    title: 'Web Vulnerability Audit Report',
    dueDate: '14 Dec 2026',
    status: 'not_started',
    instructions:
      'Audit the provided sample Express API specification for broken object-level authorization (IDOR) and missing input validation. Submit a concise PDF or written summary with remediation steps.',
  },
  {
    id: 'asg-2',
    courseTitle: 'Data Analyst & Power BI',
    title: 'Executive Revenue Dashboard Project',
    dueDate: '20 Dec 2026',
    status: 'submitted',
    instructions:
      'Design a star-schema data model and submit screenshots or PBIX documentation covering monthly cohort retention.',
  },
  {
    id: 'asg-3',
    courseTitle: 'AI & Machine Learning Fundamentals',
    title: 'Feature Engineering & Leak Audit',
    dueDate: '10 Nov 2026',
    status: 'graded',
    score: '92 / 100',
    feedback: 'Clean pipeline separation between train and validation folds. Great write-up.',
    instructions:
      'Identify target leakage in the baseline preprocessing script and refactor using scikit-learn Pipelines.',
  },
];

export const ASSESSMENTS: AssessmentItem[] = [
  {
    id: 'quiz-1',
    courseTitle: 'Cybersecurity & Ethical Hacking',
    title: 'Module 2 & 3 Security Checkpoint',
    durationMin: 15,
    status: 'available',
    questions: [
      {
        id: 'q1',
        prompt: 'Which cookie attribute prevents client-side JavaScript from reading session tokens?',
        options: ['SameSite=None', 'HttpOnly', 'Path=/', 'Max-Age'],
        correctIndex: 1,
        explanation: 'HttpOnly prevents document.cookie access from JavaScript, reducing XSS token theft.',
      },
      {
        id: 'q2',
        prompt: 'What is the authoritative source of truth for activating a course enrollment after Razorpay payment?',
        options: [
          'Client redirect query parameter',
          'Browser localStorage flag',
          'Signature-verified backend webhook',
          'Razorpay modal close event',
        ],
        correctIndex: 2,
        explanation: 'Only a backend signature-verified webhook may unlock course access.',
      },
      {
        id: 'q3',
        prompt: 'Which query technique prevents SQL injection when accepting user filters?',
        options: [
          'String concatenation with escape()',
          'Parameterized queries / ORM bindings',
          'Base64 encoding inputs',
          'Client-side regex validation only',
        ],
        correctIndex: 1,
        explanation: 'Parameterized queries separate SQL structure from untrusted input values.',
      },
    ],
  },
  {
    id: 'quiz-2',
    courseTitle: 'AI & Machine Learning Fundamentals',
    title: 'Model Evaluation Quiz',
    durationMin: 20,
    status: 'completed',
    scorePct: 90,
    questions: [
      {
        id: 'q4',
        prompt: 'Which metric is preferred when false negatives carry high cost on an imbalanced dataset?',
        options: ['Accuracy', 'Recall', 'R-squared', 'Mean Absolute Error'],
        correctIndex: 1,
        explanation: 'Recall measures how many actual positives were correctly identified.',
      },
    ],
  },
];

export const LEARNER_CERTIFICATES: CertificateItem[] = [
  {
    id: 'cert-1',
    courseTitle: 'AI & Machine Learning Fundamentals',
    certificateNo: 'JSK-2026-000123',
    verificationCode: 'demo-valid-code',
    issuedAt: '18 Nov 2026',
  },
];

export const LEARNER_RESOURCES = [
  { id: 'r1', course: 'Cybersecurity & Ethical Hacking', title: 'Threat-Modeling-Worksheet.pdf', size: '420 KB' },
  { id: 'r2', course: 'Cybersecurity & Ethical Hacking', title: 'Auth-IDOR-Checklist.pdf', size: '680 KB' },
  { id: 'r3', course: 'Cybersecurity & Ethical Hacking', title: 'SQLi-Prevention-Notes.pdf', size: '510 KB' },
  { id: 'r4', course: 'Data Analyst & Power BI', title: 'SQL-Window-Functions-Cheatsheet.pdf', size: '390 KB' },
];
