import '../config/load-env.js';
import crypto from 'node:crypto';
import type { LessonType } from '@prisma/client';
import { hashPassword } from '../lib/crypto.js';
import { prisma } from './prisma.js';

/**
 * Made-up courses for trying the platform on a development computer: `npm run db:seed:sample`.
 * Safe to run again: anything that already exists is left alone.
 */

interface SampleCourse {
  slug: string;
  category: string;
  title: string;
  summary: string;
  instructor: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  language: string;
  pricePaise: number;
  compareAtPaise: number | null;
  outcomes: string[];
  requirements: string[];
  description: string;
  modules: {
    title: string;
    lessons: { title: string; type: LessonType; durationSec: number; isFreePreview?: boolean }[];
  }[];
}

const COURSES: SampleCourse[] = [
  {
    slug: 'cybersecurity-ethical-hacking',
    category: 'Cybersecurity',
    title: 'Cybersecurity & Ethical Hacking',
    summary:
      'Master network defense, web application security testing, and real-world vulnerability assessment from scratch.',
    instructor: 'Dr. Arun Kumar B R',
    level: 'Intermediate',
    language: 'English',
    pricePaise: 499900,
    compareAtPaise: 799900,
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
        title: 'Security Foundations & Lab Setup',
        lessons: [
          { title: 'Course overview and threat modeling mindset', type: 'video', durationSec: 860, isFreePreview: true },
          { title: 'Setting up an isolated lab environment', type: 'video', durationSec: 1450, isFreePreview: true },
          { title: 'Lab checklist and safety guidelines', type: 'document', durationSec: 600 },
        ],
      },
      {
        title: 'Network Reconnaissance & Enumeration',
        lessons: [
          { title: 'TCP/IP packet flow and service discovery', type: 'video', durationSec: 1920 },
          { title: 'Scanning strategies and firewall evasion basics', type: 'video', durationSec: 1725 },
          { title: 'Module 2 Checkpoint Quiz', type: 'quiz', durationSec: 900 },
        ],
      },
      {
        title: 'Web Application Security',
        lessons: [
          { title: 'Authentication, sessions, and IDOR flaws', type: 'video', durationSec: 2295 },
          { title: 'SQL injection & input validation patterns', type: 'video', durationSec: 2490 },
          { title: 'Web Vulnerability Audit Assignment', type: 'assignment', durationSec: 3600 },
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
    level: 'Beginner',
    language: 'English',
    pricePaise: 399900,
    compareAtPaise: 599900,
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
        title: 'Python & Data Preparation',
        lessons: [
          { title: 'Welcome to Applied Machine Learning', type: 'video', durationSec: 760, isFreePreview: true },
          { title: 'Handling missing data and feature scaling', type: 'video', durationSec: 1575 },
        ],
      },
      {
        title: 'Core Supervised Algorithms',
        lessons: [
          { title: 'Linear & logistic regression intuition', type: 'video', durationSec: 2040 },
          { title: 'Tree ensembles and evaluation metrics', type: 'video', durationSec: 1790 },
          { title: 'Model Evaluation Quiz', type: 'quiz', durationSec: 1200 },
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
    level: 'Beginner',
    language: 'English',
    pricePaise: 349900,
    compareAtPaise: null,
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
        title: 'SQL for Data Analysis',
        lessons: [
          { title: 'Querying relational tables cleanly', type: 'video', durationSec: 1080, isFreePreview: true },
          { title: 'Aggregations, CTEs, and window functions', type: 'video', durationSec: 2120 },
        ],
      },
      {
        title: 'Data Modeling & DAX',
        lessons: [
          { title: 'Star schema vs flat tables', type: 'video', durationSec: 1450 },
          { title: 'Executive Revenue Dashboard Project', type: 'assignment', durationSec: 2700 },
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
    level: 'Intermediate',
    language: 'English',
    pricePaise: 0,
    compareAtPaise: null,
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
        title: 'Async & Execution Model',
        lessons: [
          { title: 'Event loop, microtasks, and cancellation', type: 'video', durationSec: 1330, isFreePreview: true },
          { title: 'Typed fetch wrappers and retry logic', type: 'video', durationSec: 1650, isFreePreview: true },
        ],
      },
    ],
  },
];

const BUNDLES = [
  {
    slug: 'security-and-engineering-track',
    title: 'Security & Full-Stack Career Track',
    description:
      'Enroll in both flagship engineering courses together and save compared to purchasing individually. Includes full access to all videos, materials, assignments, and individual course certificates.',
    courseSlugs: ['cybersecurity-ethical-hacking', 'modern-javascript-patterns'],
    pricePaise: 449900,
  },
  {
    slug: 'ai-and-analytics-bundle',
    title: 'AI & Data Analytics Complete Bundle',
    description:
      'Built for aspiring data analysts and ML practitioners who want end-to-end fluency across data querying, dashboarding, and predictive modeling.',
    courseSlugs: ['ai-ml-fundamentals', 'data-analyst-power-bi'],
    pricePaise: 599900,
  },
];

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

async function main() {
  const env = process.env.NODE_ENV ?? 'development';
  if (env !== 'development' && env !== 'test') {
    throw new Error(`Sample courses are for development only, but NODE_ENV is "${env}"`);
  }

  for (const { category, instructor, modules, ...course } of COURSES) {
    if (await prisma.course.findUnique({ where: { slug: course.slug } })) continue;

    const email = `${slugify(instructor)}@example.test`;
    const teacher = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        fullName: instructor,
        role: 'instructor',
        status: 'active',
        // Nobody knows this password, so nobody can log in as a sample instructor.
        passwordHash: await hashPassword(crypto.randomBytes(32).toString('hex')),
      },
    });

    await prisma.course.create({
      data: {
        ...course,
        status: 'published',
        instructor: { connect: { id: teacher.id } },
        category: {
          connectOrCreate: {
            where: { slug: slugify(category) },
            create: { slug: slugify(category), name: category },
          },
        },
        modules: {
          create: modules.map((m, i) => ({
            title: m.title,
            position: i + 1,
            lessons: { create: m.lessons.map((l, j) => ({ ...l, position: j + 1 })) },
          })),
        },
      },
    });
    console.log(`Added course: ${course.title}`);
  }

  for (const { courseSlugs, ...bundle } of BUNDLES) {
    if (await prisma.bundle.findUnique({ where: { slug: bundle.slug } })) continue;
    await prisma.bundle.create({
      data: {
        ...bundle,
        status: 'published',
        courses: { create: courseSlugs.map((slug) => ({ course: { connect: { slug } } })) },
      },
    });
    console.log(`Added bundle: ${bundle.title}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
