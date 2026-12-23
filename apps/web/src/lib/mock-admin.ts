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
