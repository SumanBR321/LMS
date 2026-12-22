import Link from 'next/link';
import { Check, Layers } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { BundleData } from '@/lib/catalog';
import { formatPrice, individualTotal, plural } from '@/lib/catalog-format';

export function BundleCard({ bundle }: { bundle: BundleData }) {
  const total = individualTotal(bundle.courses);
  const savings = total - bundle.pricePaise;

  return (
    <Card className="flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="brand" icon={<Layers className="h-3 w-3" aria-hidden="true" />}>
            {plural(bundle.courses.length, 'course')}
          </Badge>
          {savings > 0 && <Badge variant="success">Save {formatPrice(savings)}</Badge>}
        </div>
        <h2 className="mt-4 text-xl font-semibold text-[var(--text-heading)]">{bundle.title}</h2>
        {bundle.description && (
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--text-secondary)]">
            {bundle.description}
          </p>
        )}

        <ul className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4">
          {bundle.courses.map((course) => (
            <li key={course.slug} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-[var(--text-body)]">
                <Check className="h-4 w-4 shrink-0 text-[#0A7C34]" aria-hidden="true" />
                <span>{course.title}</span>
              </span>
              <span className="text-xs tabular-nums text-[var(--text-muted)]">
                {formatPrice(course.pricePaise)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
        <div>
          <p className="text-xl font-semibold tabular-nums text-[var(--text-heading)]">
            {formatPrice(bundle.pricePaise)}
          </p>
          {savings > 0 && (
            <p className="text-xs tabular-nums text-[var(--text-muted)]">
              <span className="line-through">{formatPrice(total)}</span> individually
            </p>
          )}
        </div>
        <Link href={`/bundles/${bundle.slug}`}>
          <Button variant="primary" size="md">
            View Bundle
          </Button>
        </Link>
      </div>
    </Card>
  );
}
