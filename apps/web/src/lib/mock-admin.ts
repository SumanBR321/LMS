export const ADMIN_METRICS = {
  totalLearners: 1248,
  totalCourses: 18,
  totalBundles: 6,
  totalRevenuePaise: 87654000, // ₹8,76,540
};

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
