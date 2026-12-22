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

export const LEARNER_RESOURCES = [
  { id: 'r1', course: 'Cybersecurity & Ethical Hacking', title: 'Threat-Modeling-Worksheet.pdf', size: '420 KB' },
  { id: 'r2', course: 'Cybersecurity & Ethical Hacking', title: 'Auth-IDOR-Checklist.pdf', size: '680 KB' },
  { id: 'r3', course: 'Cybersecurity & Ethical Hacking', title: 'SQLi-Prevention-Notes.pdf', size: '510 KB' },
  { id: 'r4', course: 'Data Analyst & Power BI', title: 'SQL-Window-Functions-Cheatsheet.pdf', size: '390 KB' },
];
