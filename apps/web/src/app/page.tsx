import Link from 'next/link';
import {
  ShieldCheck,
  Zap,
  Clock,
  Award,
  ArrowRight,
  Lock,
  Brain,
  BarChart3,
  Code2,
  Layers,
} from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatInrFromPaise } from '@jaskron/shared';

const categories = [
  { name: 'Cybersecurity', count: '6 courses', icon: <Lock className="h-5 w-5" /> },
  { name: 'AI / ML', count: '4 courses', icon: <Brain className="h-5 w-5" /> },
  { name: 'Data Analyst', count: '3 courses', icon: <BarChart3 className="h-5 w-5" /> },
  { name: 'Full Stack', count: '5 courses', icon: <Code2 className="h-5 w-5" /> },
  { name: 'Foundation', count: '4 courses', icon: <Layers className="h-5 w-5" /> },
];

const featuredCourses = [
  {
    slug: 'cybersecurity-ethical-hacking',
    category: 'Cybersecurity',
    title: 'Cybersecurity & Ethical Hacking',
    instructor: 'Dr. Arun Kumar B R',
    duration: '18h 30m',
    level: 'Intermediate',
    pricePaise: 499900,
    compareAtPaise: 799900,
    badge: 'Popular',
  },
  {
    slug: 'ai-ml-fundamentals',
    category: 'AI / ML',
    title: 'AI & Machine Learning Fundamentals',
    instructor: 'Farah Iqbal',
    duration: '14h 00m',
    level: 'Beginner',
    pricePaise: 399900,
    compareAtPaise: 599900,
    badge: 'New',
  },
  {
    slug: 'data-analyst-power-bi',
    category: 'Data Analyst',
    title: 'Data Analyst & Power BI',
    instructor: 'Daniel Chen',
    duration: '12h 15m',
    level: 'Beginner',
    pricePaise: 349900,
    compareAtPaise: null,
    badge: null,
  },
  {
    slug: 'modern-javascript-patterns',
    category: 'Full Stack',
    title: 'Modern JavaScript Patterns',
    instructor: 'Noor Al-Sayed',
    duration: '10h 45m',
    level: 'Intermediate',
    pricePaise: 0,
    compareAtPaise: null,
    badge: 'Free',
  },
];

const journeySteps = [
  'Visit Website',
  'Select Course or Bundle',
  'Register / Login',
  'Pay via Razorpay',
  'Auto Enrollment',
  'Access Dashboard',
  'Earn Certificate',
];

export default function HomePage() {
  return (
    <PublicLayout>
      {/* 1. Hero (linen) */}
      <section className="bg-[var(--bg-marketing)] py-16 lg:py-24">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 md:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="text-4xl font-semibold tracking-[-0.02em] text-[var(--text-heading)] lg:text-[48px] lg:leading-[56px]">
              Practical tech skills, built for real-world careers.
            </h1>
            <p className="mt-4 max-w-[52ch] text-lg leading-7 text-[var(--text-secondary)]">
              Structured courses in cybersecurity, AI/ML, data analytics, and full-stack engineering. Learn at your own pace and earn verified certificates.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/courses">
                <Button variant="primary" size="lg">
                  Explore Courses
                </Button>
              </Link>
              <Link href="/bundles">
                <Button variant="secondary" size="lg">
                  View Bundles
                </Button>
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { icon: <ShieldCheck className="h-4 w-4 text-[var(--orange-600)]" />, label: 'Secure Payment' },
                { icon: <Zap className="h-4 w-4 text-[var(--orange-600)]" />, label: 'Instant Enrollment' },
                { icon: <Clock className="h-4 w-4 text-[var(--orange-600)]" />, label: 'Learn at Your Pace' },
                { icon: <Award className="h-4 w-4 text-[var(--orange-600)]" />, label: 'Get Certified' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-xs font-medium text-[var(--text-heading)]">
                  {item.icon}
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Learner Dashboard Preview
              </p>
              <p className="mt-2 text-lg font-semibold text-[var(--text-heading)]">
                Cybersecurity & Ethical Hacking
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Module 4 · Web Application Security
              </p>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--slate-200)]">
                <div className="h-full w-[62%] rounded-full bg-[var(--orange-600)]" />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                <span>62% complete</span>
                <span>12 / 19 lessons</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* 2. Categories (white) */}
      <section className="bg-[var(--bg-surface)] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.01em] text-[var(--text-heading)]">
            Browse by category
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {categories.map((cat) => (
              <Link key={cat.name} href={`/courses?category=${encodeURIComponent(cat.name)}`}>
                <Card compact interactive className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-700)]">
                    {cat.icon}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-heading)]">{cat.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{cat.count}</p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Featured courses (linen) */}
      <section className="bg-[var(--bg-marketing)] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold tracking-[-0.01em] text-[var(--text-heading)]">
              Featured courses
            </h2>
            <Link
              href="/courses"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-link)] hover:text-[var(--text-link-hover)]"
            >
              <span>View all courses</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredCourses.map((course) => (
              <Link key={course.slug} href={`/courses/${course.slug}`}>
                <Card compact interactive className="flex h-full flex-col justify-between p-0 overflow-hidden">
                  <div>
                    <div className="relative flex aspect-video items-center justify-center bg-[var(--navy-800)]">
                      {course.badge && (
                        <span className="absolute top-3 left-3 rounded-[6px] bg-[var(--white)] px-2 py-0.5 text-xs font-semibold text-[var(--navy-950)]">
                          {course.badge}
                        </span>
                      )}
                      <Lock className="h-8 w-8 text-[var(--slate-300)]" />
                    </div>
                    <div className="p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {course.category}
                      </p>
                      <h3 className="mt-1 line-clamp-2 text-base font-semibold text-[var(--text-heading)]">
                        {course.title}
                      </h3>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">{course.instructor}</p>
                      <p className="mt-2 text-xs text-[var(--text-muted)]">
                        {course.duration} · {course.level}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] px-4 py-3">
                    <span className="text-base font-semibold tabular-nums text-[var(--text-heading)]">
                      {course.pricePaise === 0 ? 'Free' : formatInrFromPaise(course.pricePaise)}
                    </span>
                    {course.compareAtPaise && (
                      <span className="text-xs tabular-nums text-[var(--text-muted)] line-through">
                        {formatInrFromPaise(course.compareAtPaise)}
                      </span>
                    )}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. How it works (white) */}
      <section className="bg-[var(--bg-surface)] py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <h2 className="text-2xl font-semibold tracking-[-0.01em] text-[var(--text-heading)]">
            How it works
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-7">
            {journeySteps.map((step, idx) => (
              <div key={step} className="flex items-start gap-3 lg:flex-col lg:items-center lg:text-center">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--navy-900)] text-xs font-semibold tabular-nums text-[var(--white)]">
                  {idx + 1}
                </span>
                <p className="text-sm font-medium text-[var(--text-heading)]">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. CTA band (navy-900) */}
      <section className="bg-[var(--bg-inverse)] py-16">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-4 md:flex-row md:items-center md:px-6">
          <div>
            <Badge variant="brand">Start Learning</Badge>
            <h2 className="mt-3 text-2xl font-semibold text-[var(--white)]">
              Ready to build your next technical skill?
            </h2>
          </div>
          <Link href="/courses">
            <Button variant="primary" size="lg">
              Explore Courses
            </Button>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
