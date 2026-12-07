export interface LessonItem {
  id: string;
  title: string;
  type: 'video' | 'document' | 'text' | 'quiz' | 'assignment';
  duration: string;
  isFreePreview?: boolean;
}

export interface ModuleItem {
  id: string;
  title: string;
  duration: string;
  lessons: LessonItem[];
}

export interface CourseDetail {
  slug: string;
  category: string;
  title: string;
  summary: string;
  instructor: string;
  instructorRole: string;
  instructorBio: string;
  duration: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  language: string;
  lastUpdated: string;
  pricePaise: number;
  compareAtPaise: number | null;
  badge: string | null;
  outcomes: string[];
  requirements: string[];
  description: string;
  modules: ModuleItem[];
}

export interface BundleDetail {
  slug: string;
  title: string;
  summary: string;
  description: string;
  courseSlugs: string[];
  pricePaise: number;
}

export const COURSES: CourseDetail[] = [
  {
    slug: 'cybersecurity-ethical-hacking',
    category: 'Cybersecurity',
    title: 'Cybersecurity & Ethical Hacking',
    summary:
      'Master network defense, web application security testing, and real-world vulnerability assessment from scratch.',
    instructor: 'Dr. Arun Kumar B R',
    instructorRole: 'Principal Security Architect',
    instructorBio:
      '14+ years securing enterprise cloud and financial infrastructure across India and APAC.',
    duration: '18h 30m',
    level: 'Intermediate',
    language: 'English',
    lastUpdated: 'November 2026',
    pricePaise: 499900,
    compareAtPaise: 799900,
    badge: 'Popular',
    outcomes: [
      'Identify and mitigate OWASP Top 10 web vulnerabilities',
      'Perform structured network reconnaissance and port analysis',
      'Audit authentication, session handling, and API access control',
      'Write clear, actionable security findings reports',
    ],
    requirements: [
      'Basic familiarity with HTTP, Linux command line, and networking concepts',
      'A computer with at least 8 GB RAM for lab exercises',
    ],
    description:
      'This hands-on program walks through offensive and defensive security practices used by modern AppSec and SOC teams. Each module pairs concise theory with guided lab walkthroughs and practical assignments.',
    modules: [
      {
        id: 'm1',
        title: 'Module 1 · Security Foundations & Lab Setup',
        duration: '2h 15m',
        lessons: [
          { id: 'l1', title: 'Course overview and threat modeling mindset', type: 'video', duration: '14:20', isFreePreview: true },
          { id: 'l2', title: 'Setting up an isolated lab environment', type: 'video', duration: '24:10', isFreePreview: true },
          { id: 'l3', title: 'Lab checklist and safety guidelines', type: 'document', duration: '10:00' },
        ],
      },
      {
        id: 'm2',
        title: 'Module 2 · Network Reconnaissance & Enumeration',
        duration: '4h 10m',
        lessons: [
          { id: 'l4', title: 'TCP/IP packet flow and service discovery', type: 'video', duration: '32:00' },
          { id: 'l5', title: 'Scanning strategies and firewall evasion basics', type: 'video', duration: '28:45' },
          { id: 'l6', title: 'Module 2 Checkpoint Quiz', type: 'quiz', duration: '15:00' },
        ],
      },
      {
        id: 'm3',
        title: 'Module 3 · Web Application Security',
        duration: '6h 40m',
        lessons: [
          { id: 'l7', title: 'Authentication, sessions, and IDOR flaws', type: 'video', duration: '38:15' },
          { id: 'l8', title: 'SQL injection & input validation patterns', type: 'video', duration: '41:30' },
          { id: 'l9', title: 'Web Vulnerability Audit Assignment', type: 'assignment', duration: '60:00' },
        ],
      },
    ],
  },
  {
    slug: 'ai-ml-fundamentals',
    category: 'AI / ML',
    title: 'AI & Machine Learning Fundamentals',
    summary:
      'Build a strong foundation in supervised learning, feature engineering, evaluation metrics, and practical model deployment.',
    instructor: 'Farah Iqbal',
    instructorRole: 'Lead ML Engineer',
    instructorBio:
      'Leads applied machine learning teams building production forecasting and NLP pipelines.',
    duration: '14h 00m',
    level: 'Beginner',
    language: 'English',
    lastUpdated: 'November 2026',
    pricePaise: 399900,
    compareAtPaise: 599900,
    badge: 'New',
    outcomes: [
      'Prepare clean tabular datasets and avoid data leakage',
      'Train and evaluate regression and classification models',
      'Tune hyperparameters using cross-validation',
      'Package and serve a trained model behind a REST API',
    ],
    requirements: ['Basic Python syntax (variables, loops, functions)', 'High-school algebra fundamentals'],
    description:
      'Designed for engineers and analysts transitioning into machine learning. Focuses on intuition, clean validation workflows, and real datasets rather than black-box copy-pasting.',
    modules: [
      {
        id: 'm1',
        title: 'Module 1 · Python & Data Preparation',
        duration: '3h 20m',
        lessons: [
          { id: 'l10', title: 'Welcome to Applied Machine Learning', type: 'video', duration: '12:40', isFreePreview: true },
          { id: 'l11', title: 'Handling missing data and feature scaling', type: 'video', duration: '26:15' },
        ],
      },
      {
        id: 'm2',
        title: 'Module 2 · Core Supervised Algorithms',
        duration: '5h 40m',
        lessons: [
          { id: 'l12', title: 'Linear & logistic regression intuition', type: 'video', duration: '34:00' },
          { id: 'l13', title: 'Tree ensembles and evaluation metrics', type: 'video', duration: '29:50' },
          { id: 'l14', title: 'Model Evaluation Quiz', type: 'quiz', duration: '20:00' },
        ],
      },
    ],
  },
  {
    slug: 'data-analyst-power-bi',
    category: 'Data Analyst',
    title: 'Data Analyst & Power BI',
    summary:
      'Turn raw business datasets into clear SQL queries, clean data models, and executive Power BI dashboards.',
    instructor: 'Daniel Chen',
    instructorRole: 'Senior Analytics Consultant',
    instructorBio:
      'Has built BI and reporting systems for fintech, SaaS, and retail operations.',
    duration: '12h 15m',
    level: 'Beginner',
    language: 'English',
    lastUpdated: 'October 2026',
    pricePaise: 349900,
    compareAtPaise: null,
    badge: null,
    outcomes: [
      'Write analytical SQL queries with joins, CTEs, and window functions',
      'Design star-schema data models in Power BI',
      'Write clean DAX measures for KPIs and cohort tracking',
      'Build accessible, clutter-free executive dashboards',
    ],
    requirements: ['Familiarity with spreadsheets (Excel or Google Sheets)'],
    description:
      'Covers the complete analytics workflow from querying PostgreSQL tables to publishing interactive Power BI reports that stakeholders actually trust.',
    modules: [
      {
        id: 'm1',
        title: 'Module 1 · SQL for Data Analysis',
        duration: '4h 30m',
        lessons: [
          { id: 'l15', title: 'Querying relational tables cleanly', type: 'video', duration: '18:00', isFreePreview: true },
          { id: 'l16', title: 'Aggregations, CTEs, and window functions', type: 'video', duration: '35:20' },
        ],
      },
      {
        id: 'm2',
        title: 'Module 2 · Data Modeling & DAX',
        duration: '4h 45m',
        lessons: [
          { id: 'l17', title: 'Star schema vs flat tables', type: 'video', duration: '24:10' },
          { id: 'l18', title: 'Executive Revenue Dashboard Project', type: 'assignment', duration: '45:00' },
        ],
      },
    ],
  },
  {
    slug: 'modern-javascript-patterns',
    category: 'Full Stack',
    title: 'Modern JavaScript Patterns',
    summary:
      'Understand asynchronous JavaScript, TypeScript safety patterns, and modular architecture for scalable web apps.',
    instructor: 'Noor Al-Sayed',
    instructorRole: 'Staff Frontend Engineer',
    instructorBio:
      'Specializes in TypeScript architecture, browser performance, and accessible design systems.',
    duration: '10h 45m',
    level: 'Intermediate',
    language: 'English',
    lastUpdated: 'November 2026',
    pricePaise: 0,
    compareAtPaise: null,
    badge: 'Free',
    outcomes: [
      'Master Promises, async/await, and structured error handling',
      'Apply strict TypeScript discriminated unions and generics',
      'Avoid common state-management and memory-leak pitfalls',
    ],
    requirements: ['Basic HTML, CSS, and JavaScript syntax'],
    description:
      'A focused intermediate course covering the JavaScript and TypeScript patterns you use daily in production React and Node.js applications.',
    modules: [
      {
        id: 'm1',
        title: 'Module 1 · Async & Execution Model',
        duration: '3h 15m',
        lessons: [
          { id: 'l19', title: 'Event loop, microtasks, and cancellation', type: 'video', duration: '22:10', isFreePreview: true },
          { id: 'l20', title: 'Typed fetch wrappers and retry logic', type: 'video', duration: '27:30', isFreePreview: true },
        ],
      },
    ],
  },
];

export const BUNDLES: BundleDetail[] = [
  {
    slug: 'security-and-engineering-track',
    title: 'Security & Full-Stack Career Track',
    summary:
      'Combine offensive/defensive cybersecurity skills with modern TypeScript patterns for application security engineers.',
    description:
      'Enroll in both flagship engineering courses together and save compared to purchasing individually. Includes full access to all videos, materials, assignments, and individual course certificates.',
    courseSlugs: ['cybersecurity-ethical-hacking', 'modern-javascript-patterns'],
    pricePaise: 449900,
  },
  {
    slug: 'ai-and-analytics-bundle',
    title: 'AI & Data Analytics Complete Bundle',
    summary:
      'Go from SQL and Power BI reporting to building and evaluating supervised machine learning models.',
    description:
      'Built for aspiring data analysts and ML practitioners who want end-to-end fluency across data querying, dashboarding, and predictive modeling.',
    courseSlugs: ['ai-ml-fundamentals', 'data-analyst-power-bi'],
    pricePaise: 599900,
  },
];

export function getCourseBySlug(slug: string): CourseDetail | undefined {
  return COURSES.find((c) => c.slug === slug);
}

export function getBundleBySlug(slug: string): BundleDetail | undefined {
  return BUNDLES.find((b) => b.slug === slug);
}

export function getBundlesForCourse(courseSlug: string): BundleDetail[] {
  return BUNDLES.filter((b) => b.courseSlugs.includes(courseSlug));
}
