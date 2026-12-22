'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { CategoryData } from '@/lib/catalog';
import {
  LEVELS,
  PRICES,
  SORTS,
  parseFilters,
  toQuery,
  type CourseFilters,
} from '@/lib/course-filters';

const boxClass = 'h-4 w-4 border-[var(--border-strong)] accent-[var(--orange-600)]';

/**
 * Keeps the filters in the address, so results can be shared and the back button works.
 * It is a normal GET form, so searching also works before the page's scripts load.
 */
export function CourseFilterForm({
  filters,
  categories,
  summary,
  children,
}: {
  filters: CourseFilters;
  categories: CategoryData[];
  summary: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const formRef = React.useRef<HTMLFormElement>(null);
  const [pending, startTransition] = React.useTransition();
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const currentQuery = toQuery(filters);
  const activeCount = filters.category.length + filters.level.length + (filters.price ? 1 : 0);

  // Links and the back button change the address without touching the form, so match it again.
  React.useEffect(() => {
    const current = parseFilters(
      Object.fromEntries(
        ['q', 'category', 'level', 'price', 'sort'].map((key) => [
          key,
          new URLSearchParams(currentQuery).getAll(key),
        ]),
      ),
    );
    for (const el of Array.from(formRef.current?.elements ?? [])) {
      if (el instanceof HTMLSelectElement) {
        el.value = current.sort;
      } else if (el instanceof HTMLInputElement) {
        if (el.type === 'checkbox') {
          el.checked = current[el.name as 'category' | 'level'].includes(el.value);
        } else if (el.type === 'radio') {
          el.checked = current.price === el.value;
        } else {
          el.value = current.q;
        }
      }
    }
  }, [currentQuery]);

  const apply = () => {
    const data = new FormData(formRef.current!);
    const values = (key: string) => data.getAll(key).map(String);
    const query = toQuery(
      parseFilters({
        q: values('q'),
        category: values('category'),
        level: values('level'),
        price: values('price'),
        sort: values('sort'),
      }),
    );
    startTransition(() => router.push(query ? `/courses?${query}` : '/courses', { scroll: false }));
  };

  return (
    <form
      ref={formRef}
      action="/courses"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onChange={(e) => {
        // Boxes and lists apply at once; typing waits for Enter or the Search button.
        const target = e.target as HTMLElement;
        if (!(target instanceof HTMLInputElement && target.type === 'search')) apply();
      }}
    >
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-10">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <div role="search" className="flex max-w-xl items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                maxLength={100}
                defaultValue={filters.q}
                placeholder="Search courses, skills, or instructors"
                aria-label="Search courses"
                className="h-12 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-4 pl-10 text-sm text-[var(--text-heading)] placeholder:text-[var(--text-muted)] focus:border-[var(--orange-600)] focus:outline-none"
              />
            </div>
            <Button type="submit" variant="primary" size="lg">
              Search
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-[var(--bg-canvas)] py-10">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 md:px-6 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <Card compact>
              <h2 className="hidden text-sm font-semibold text-[var(--text-heading)] lg:block">
                Filters
              </h2>
              {/* On small screens the filters start closed, so the courses are visible first. */}
              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="course-filters"
                onClick={() => setFiltersOpen((open) => !open)}
                className="flex w-full items-center justify-between text-sm font-semibold text-[var(--text-heading)] lg:hidden"
              >
                <span>Filters{activeCount > 0 && ` (${activeCount})`}</span>
                <ChevronDown
                  className={`h-5 w-5 text-[var(--text-secondary)] ${filtersOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <div
                id="course-filters"
                className={`mt-4 space-y-5 text-sm text-[var(--text-secondary)] lg:block ${filtersOpen ? '' : 'hidden'}`}
              >
                {categories.length > 0 && (
                  <fieldset>
                    <legend className="font-medium text-[var(--text-heading)]">Category</legend>
                    <div className="mt-2 space-y-1.5">
                      {categories.map((cat) => (
                        <label key={cat.slug} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            name="category"
                            value={cat.slug}
                            defaultChecked={filters.category.includes(cat.slug)}
                            className={boxClass}
                          />
                          <span>{cat.name}</span>
                          <span className="ml-auto text-xs tabular-nums text-[var(--text-muted)]">
                            {cat.courseCount}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <fieldset>
                  <legend className="font-medium text-[var(--text-heading)]">Level</legend>
                  <div className="mt-2 space-y-1.5">
                    {LEVELS.map((level) => (
                      <label key={level} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="level"
                          value={level}
                          defaultChecked={filters.level.includes(level)}
                          className={boxClass}
                        />
                        <span>{level}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="font-medium text-[var(--text-heading)]">Price</legend>
                  <div className="mt-2 space-y-1.5">
                    {PRICES.map((price) => (
                      <label key={price.value} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="price"
                          value={price.value}
                          defaultChecked={filters.price === price.value}
                          className={boxClass}
                        />
                        <span>{price.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </Card>
          </aside>

          <div className="lg:col-span-9">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="text-sm text-[var(--text-secondary)]">
                {summary}
              </p>
              <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <span>Sort by</span>
                <select
                  name="sort"
                  defaultValue={filters.sort}
                  className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
                >
                  {SORTS.map((sort) => (
                    <option key={sort.value} value={sort.value}>
                      {sort.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div aria-busy={pending} className={pending ? 'opacity-60' : undefined}>
              {children}
            </div>
          </div>
        </div>
      </section>
    </form>
  );
}
