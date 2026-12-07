import Link from 'next/link';
import { ShieldCheck, Target, BookOpen } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const values = [
  {
    icon: <Target className="h-5 w-5" aria-hidden="true" />,
    title: 'Outcome-driven curriculum',
    description:
      'Every course focuses on practical engineering, security, and analytical workflows used in production environments.',
  },
  {
    icon: <BookOpen className="h-5 w-5" aria-hidden="true" />,
    title: 'Structured self-paced study',
    description:
      'Organized modules, downloadable reference notes, assignments, and checkpoints let learners build mastery without clutter.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5" aria-hidden="true" />,
    title: 'Verifiable credentials',
    description:
      'Completion certificates carry unique verification codes so employers and institutions can confirm authenticity.',
  },
];

export default function AboutPage() {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-marketing)] py-16">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <h1 className="text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
            About JASKRON Learning
          </h1>
          <p className="mt-4 max-w-[60ch] text-lg leading-7 text-[var(--text-secondary)]">
            Built by JASKRON Technologies Pvt Ltd to deliver focused, credible technical education in cybersecurity, AI/ML, analytics, and software engineering.
          </p>
        </div>
      </section>

      <section className="bg-[var(--bg-surface)] py-16">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <div className="max-w-[720px]">
            <h2 className="text-2xl font-semibold text-[var(--text-heading)]">Our mission</h2>
            <p className="mt-3 text-base leading-7 text-[var(--text-body)]">
              We design technical training around real architecture, disciplined security habits, and hands-on problem solving so learners can apply what they study immediately on the job.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {values.map((val) => (
              <Card key={val.title}>
                <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-700)]">
                  {val.icon}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[var(--text-heading)]">{val.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                  {val.description}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[var(--bg-inverse)] py-14">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-4 md:flex-row md:items-center md:px-6">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--white)]">
              Explore our course catalog
            </h2>
            <p className="mt-1 text-sm text-[var(--slate-300)]">
              Browse individual courses or career-track bundles.
            </p>
          </div>
          <Link href="/courses">
            <Button variant="primary" size="lg">
              View Courses
            </Button>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
