export const ADMIN_METRICS = {
  totalLearners: 1248,
  totalCourses: 18,
  totalBundles: 6,
  totalRevenuePaise: 87654000, // ₹8,76,540
};

export const ENROLLMENTS_TREND = [
  { label: 'Oct', value: 142 },
  { label: 'Nov', value: 198 },
  { label: 'Dec', value: 234 },
  { label: 'Jan', value: 215 },
  { label: 'Feb', value: 276 },
  { label: 'Mar', value: 318 },
];

export const COURSE_PERFORMANCE = [
  { name: 'Cybersecurity & Ethical Hacking', count: 399, sharePct: 32, color: '#22314F' },
  { name: 'AI & ML Fundamentals', count: 299, sharePct: 24, color: '#EA580C' },
  { name: 'Data Analyst & Power BI', count: 225, sharePct: 18, color: '#3F78B5' },
  { name: 'Full Stack Engineering', count: 200, sharePct: 16, color: '#94A3B8' },
  { name: 'Foundation Track', count: 125, sharePct: 10, color: '#2F8F6B' },
];

export const ADMIN_COURSES = [
  {
    id: 'crs-1',
    slug: 'cybersecurity-ethical-hacking',
    title: 'Cybersecurity & Ethical Hacking',
    category: 'Cybersecurity',
    enrollments: 399,
    pricePaise: 499900,
    status: 'published' as const,
  },
  {
    id: 'crs-2',
    slug: 'ai-ml-fundamentals',
    title: 'AI & Machine Learning Fundamentals',
    category: 'AI / ML',
    enrollments: 299,
    pricePaise: 399900,
    status: 'published' as const,
  },
  {
    id: 'crs-3',
    slug: 'data-analyst-power-bi',
    title: 'Data Analyst & Power BI',
    category: 'Data Analyst',
    enrollments: 225,
    pricePaise: 349900,
    status: 'published' as const,
  },
  {
    id: 'crs-4',
    slug: 'cloud-security-essentials',
    title: 'Cloud Security Essentials',
    category: 'Cybersecurity',
    enrollments: 0,
    pricePaise: 449900,
    status: 'draft' as const,
  },
];

export const ADMIN_COUPONS = [
  {
    code: 'WELCOME10',
    type: 'Percentage',
    value: '10%',
    redemptions: '142 / 500',
    validUntil: '31 Dec 2026',
    active: true,
  },
  {
    code: 'FESTIVE500',
    type: 'Flat',
    value: '₹500',
    redemptions: '88 / 200',
    validUntil: '15 Jan 2027',
    active: true,
  },
  {
    code: 'EARLYBIRD',
    type: 'Percentage',
    value: '20%',
    redemptions: '100 / 100',
    validUntil: '30 Nov 2026',
    active: false,
  },
];

export const CONTENT_LIBRARY_ITEMS = [
  {
    id: 'vid-1',
    title: '01-threat-modeling-mindset.mp4',
    kind: 'Video (Mux)',
    durationOrSize: '14:20',
    status: 'ready' as const,
    uploadedAt: '12 Nov 2026',
  },
  {
    id: 'vid-2',
    title: '07-auth-sessions-idor.mp4',
    kind: 'Video (Mux)',
    durationOrSize: '38:15',
    status: 'processing' as const,
    uploadedAt: '07 Dec 2026',
  },
  {
    id: 'doc-1',
    title: 'Auth-IDOR-Checklist.pdf',
    kind: 'Document (S3)',
    durationOrSize: '680 KB',
    status: 'ready' as const,
    uploadedAt: '14 Nov 2026',
  },
];

export const ADMIN_STUDENTS = [
  {
    id: 'usr-1',
    name: 'Jeethendra Reddy',
    email: 'jeethendra@example.com',
    enrollments: 3,
    avgProgressPct: 60,
    status: 'active' as const,
    joinedAt: '14 Oct 2026',
  },
  {
    id: 'usr-2',
    name: 'Amina Farooq',
    email: 'amina@example.com',
    enrollments: 2,
    avgProgressPct: 85,
    status: 'active' as const,
    joinedAt: '20 Oct 2026',
  },
  {
    id: 'usr-3',
    name: 'Rohan Kulkarni',
    email: 'rohan@example.com',
    enrollments: 1,
    avgProgressPct: 12,
    status: 'suspended' as const,
    joinedAt: '02 Nov 2026',
  },
];

export const ADMIN_PAYMENTS = [
  {
    id: 'JSK-ORD-2026-0142',
    razorpayPaymentId: 'pay_Q9x7Kp21Lm',
    learner: 'Jeethendra Reddy',
    item: 'Cybersecurity & Ethical Hacking',
    amountPaise: 499900,
    method: 'UPI',
    status: 'captured' as const,
    date: '18 Nov 2026',
  },
  {
    id: 'JSK-ORD-2026-0141',
    razorpayPaymentId: 'pay_Q9x2Ab90Pq',
    learner: 'Amina Farooq',
    item: 'AI & Data Analytics Complete Bundle',
    amountPaise: 599900,
    method: 'Card',
    status: 'captured' as const,
    date: '17 Nov 2026',
  },
  {
    id: 'JSK-ORD-2026-0140',
    razorpayPaymentId: 'pay_Q9w8Zx11Mn',
    learner: 'Rohan Kulkarni',
    item: 'Data Analyst & Power BI',
    amountPaise: 349900,
    method: 'Netbanking',
    status: 'failed' as const,
    date: '16 Nov 2026',
  },
];

export const ADMIN_AUDIT_LOGS = [
  {
    id: 'aud-1',
    timestamp: '07 Dec 2026, 14:12 IST',
    actor: 'admin@jaskronlearning.com',
    action: 'user.suspended',
    target: 'Rohan Kulkarni (usr-3)',
    ip: '103.21.44.12',
  },
  {
    id: 'aud-2',
    timestamp: '06 Dec 2026, 18:40 IST',
    actor: 'admin@jaskronlearning.com',
    action: 'course.published',
    target: 'Cybersecurity & Ethical Hacking (crs-1)',
    ip: '103.21.44.12',
  },
  {
    id: 'aud-3',
    timestamp: '05 Dec 2026, 11:05 IST',
    actor: 'admin@jaskronlearning.com',
    action: 'enrollment.granted',
    target: 'Amina Farooq -> AI & ML Fundamentals',
    ip: '103.21.44.12',
  },
];

export const ADMIN_BUNDLES = [
  {
    slug: 'security-and-engineering-track',
    title: 'Security & Full-Stack Career Track',
    summary:
      'Combine offensive/defensive cybersecurity skills with modern TypeScript patterns for application security engineers.',
    courseSlugs: ['cybersecurity-ethical-hacking', 'modern-javascript-patterns'],
    pricePaise: 449900,
  },
  {
    slug: 'ai-and-analytics-bundle',
    title: 'AI & Data Analytics Complete Bundle',
    summary:
      'Go from SQL and Power BI reporting to building and evaluating supervised machine learning models.',
    courseSlugs: ['ai-ml-fundamentals', 'data-analyst-power-bi'],
    pricePaise: 599900,
  },
];
