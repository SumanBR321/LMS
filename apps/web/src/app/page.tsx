import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import {
  ShieldCheck,
  Zap,
  Clock,
  Award,
  ArrowRight,
} from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { BundleCard } from '@/components/course/BundleCard';
import { CategoryIcon } from '@/components/course/CategoryIcon';
import { CourseCard } from '@/components/course/CourseCard';
import { getBundles, getCategories, getCourses } from '@/lib/catalog';
import { plural } from '@/lib/catalog-format';

const journeySteps = [
  'Visit Website',
  'Select Course or Bundle',
  'Register / Login',
  'Pay via Razorpay',
  'Auto Enrollment',
  'Access Dashboard',
  'Earn Certificate',
];

const sectionTitle = 'text-2xl font-semibold tracking-[-0.01em] text-[var(--text-heading)]';

/** The rest of the home page is still useful without this, so a catalog fault only hides it. */
async function loadHomeCatalog() {
  // Outside the try block, because Next.js uses this call to stop building the page in advance.
  await connection();
  try {
    const [categories, featured, bundles] = await Promise.all([
      getCategories(),
      getCourses('pageSize=4'),
      getBundles(),
    ]);
    return { categories, courses: featured.courses, bundles: bundles.slice(0, 2) };
  } catch (err) {
    console.error('Home page catalog could not be loaded', err);
    return null;
  }
}

async function HomeCatalog() {
  const catalog = await loadHomeCatalog();
  if (!catalog) return null;
  const { categories, courses, bundles } = catalog;

  return (
    <>
      {/* 2. Categories (white) */}
      {categories.length > 0 && (
        <section className="bg-[var(--bg-surface)] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4 md:px-6">
            <h2 className={sectionTitle}>Browse by category</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {categories.map((cat) => (
                <Link key={cat.slug} href={`/courses?category=${encodeURIComponent(cat.slug)}`}>
                  <Card compact interactive className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-700)]">
                      <CategoryIcon slug={cat.slug} className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-heading)]">{cat.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {plural(cat.courseCount, 'course')}
                      </p>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Featured courses (linen) */}
      {courses.length > 0 && (
        <section className="bg-[var(--bg-marketing)] py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4 md:px-6">
            <div className="flex items-center justify-between">
              <h2 className={sectionTitle}>Featured courses</h2>
              <Link
                href="/courses"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-link)] hover:text-[var(--text-link-hover)]"
              >
                <span>View all courses</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Bundles (white) */}
      {bundles.length > 0 && (
        <section className="bg-[var(--bg-surface)] pt-16 lg:pt-24">
          <div className="mx-auto max-w-[1200px] px-4 md:px-6">
            <h2 className={sectionTitle}>Save with bundles</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {bundles.map((bundle) => (
                <BundleCard key={bundle.id} bundle={bundle} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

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

      <Suspense fallback={null}>
        <HomeCatalog />
      </Suspense>

      {/* 5. How it works (white) */}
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

      {/* 6. CTA band (navy-900) */}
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
