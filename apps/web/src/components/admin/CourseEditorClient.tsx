'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Upload } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

type EditorTab = 'details' | 'curriculum' | 'content' | 'pricing' | 'settings';

export function CourseEditorClient({
  isNew,
  initialTitle = '',
  initialSlug = '',
  initialCategory = 'Cybersecurity',
  initialPriceInr = '4999',
}: {
  isNew?: boolean;
  initialTitle?: string;
  initialSlug?: string;
  initialCategory?: string;
  initialPriceInr?: string;
}) {
  const [tab, setTab] = React.useState<EditorTab>('details');
  const [title, setTitle] = React.useState(initialTitle);
  const [slug, setSlug] = React.useState(initialSlug);
  const [category, setCategory] = React.useState(initialCategory);
  const [priceInr, setPriceInr] = React.useState(initialPriceInr);
  const [savedNotice, setSavedNotice] = React.useState(false);

  const tabs: { id: EditorTab; label: string }[] = [
    { id: 'details', label: 'Details' },
    { id: 'curriculum', label: 'Curriculum' },
    { id: 'content', label: 'Content Uploads' },
    { id: 'pricing', label: 'Pricing' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to courses</span>
          </Link>
          <h2 className="text-2xl font-semibold text-[var(--text-heading)]">
            {isNew ? 'Create Course' : title || 'Edit Course'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="md" onClick={() => setSavedNotice(true)}>
            Save Draft
          </Button>
          <Button variant="primary" size="md" onClick={() => setSavedNotice(true)}>
            Publish
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-[var(--radius-md)] border border-[#BBF7D0] bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#003D1B]">
          Course changes saved (preview state).
        </div>
      )}

      <div className="flex overflow-x-auto border-b border-[var(--border-subtle)]" role="tablist">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={[
                'h-11 shrink-0 px-4 text-sm transition-colors duration-120',
                active
                  ? 'border-b-2 border-[var(--orange-600)] font-semibold text-[var(--text-heading)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]',
              ].join(' ')}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'details' && (
        <Card className="max-w-[640px] space-y-4">
          <Input
            label="Course title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Cybersecurity & Ethical Hacking"
          />
          <Input
            label="URL slug"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="cybersecurity-ethical-hacking"
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="crs-cat" className="text-sm font-medium text-[var(--text-heading)]">
              Category
            </label>
            <select
              id="crs-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-heading)]"
            >
              {['Cybersecurity', 'AI / ML', 'Data Analyst', 'Full Stack', 'Foundation'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="crs-desc" className="text-sm font-medium text-[var(--text-heading)]">
              Description
            </label>
            <textarea
              id="crs-desc"
              rows={4}
              placeholder="Summarize outcomes, target audience, and curriculum highlights..."
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-heading)] focus:border-[var(--orange-600)] focus:outline-none"
            />
          </div>
        </Card>
      )}

      {tab === 'curriculum' && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[var(--text-heading)]">
              Modules &amp; Lessons
            </h3>
            <Button variant="secondary" size="sm" leadingIcon={<Plus className="h-4 w-4" />}>
              Add Module
            </Button>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-sm">
            <p className="font-semibold text-[var(--text-heading)]">
              Module 1 · Security Foundations &amp; Lab Setup
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li>1. Course overview and threat modeling mindset (Video · Free Preview)</li>
              <li>2. Setting up an isolated lab environment (Video)</li>
            </ul>
          </div>
        </Card>
      )}

      {tab === 'content' && (
        <Card className="max-w-[640px] space-y-4">
          <h3 className="text-base font-semibold text-[var(--text-heading)]">
            Upload Video &amp; Study Materials
          </h3>
          <div className="rounded-[var(--radius-lg)] border-[1.5px] border-dashed border-[var(--border-default)] bg-[var(--bg-subtle)] p-6 text-center">
            <Upload className="mx-auto h-6 w-6 text-[var(--text-secondary)]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[var(--text-heading)]">
              Direct upload to Mux (video) or private S3 bucket (PDF/XLSX/ZIP)
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Files are stored privately and served only via short-lived signed URLs.
            </p>
          </div>
        </Card>
      )}

      {tab === 'pricing' && (
        <Card className="max-w-[560px] space-y-4">
          <Input
            label="Price (INR)"
            type="number"
            value={priceInr}
            onChange={(e) => setPriceInr(e.target.value)}
            helperText="Stored in integer paise on the backend (₹1 = 100 paise)"
          />
          <Input label="Compare-at price (INR)" type="number" placeholder="7999" />
        </Card>
      )}

      {tab === 'settings' && (
        <Card className="max-w-[560px] space-y-4">
          <Input
            label="Certificate completion threshold (%)"
            type="number"
            defaultValue="90"
            helperText="Minimum lesson & assessment completion required to auto-issue certificate"
          />
          <label className="flex items-center gap-2.5 text-sm text-[var(--text-body)]">
            <input type="checkbox" defaultChecked className="h-4 w-4 rounded border-[var(--border-strong)]" />
            <span>Issue completion certificate automatically</span>
          </label>
        </Card>
      )}
    </div>
  );
}
