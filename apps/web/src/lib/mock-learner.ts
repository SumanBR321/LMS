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

export const LEARNER_RESOURCES = [
  { id: 'r1', course: 'Cybersecurity & Ethical Hacking', title: 'Threat-Modeling-Worksheet.pdf', size: '420 KB' },
  { id: 'r2', course: 'Cybersecurity & Ethical Hacking', title: 'Auth-IDOR-Checklist.pdf', size: '680 KB' },
  { id: 'r3', course: 'Cybersecurity & Ethical Hacking', title: 'SQLi-Prevention-Notes.pdf', size: '510 KB' },
  { id: 'r4', course: 'Data Analyst & Power BI', title: 'SQL-Window-Functions-Cheatsheet.pdf', size: '390 KB' },
];
