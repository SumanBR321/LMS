import { PublicLayout } from '@/components/layout/PublicLayout';

export interface LegalSection {
  heading: string;
  body: string;
}

export function LegalPageTemplate({
  title,
  lastUpdated,
  sections,
}: {
  title: string;
  lastUpdated: string;
  sections: LegalSection[];
}) {
  return (
    <PublicLayout>
      <section className="bg-[var(--bg-surface)] py-12">
        <div className="mx-auto max-w-[720px] px-4 md:px-6">
          <h1 className="text-[32px] leading-10 font-semibold tracking-[-0.015em] text-[var(--text-heading)]">
            {title}
          </h1>
          <p className="mt-2 text-xs text-[var(--text-muted)]">Last updated {lastUpdated}</p>

          <div className="mt-8 space-y-8 border-t border-[var(--border-subtle)] pt-8">
            {sections.map((section, idx) => (
              <section key={section.heading}>
                <h2 className="text-xl font-semibold text-[var(--text-heading)]">
                  {idx + 1}. {section.heading}
                </h2>
                <p className="mt-2 text-base leading-7 text-[var(--text-body)]">{section.body}</p>
              </section>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
