'use client';

import * as React from 'react';
import { BarChart3, Download } from 'lucide-react';
import { formatInrFromPaise, toCsv } from '@jaskron/shared';
import { DataTable } from '@/components/admin/ListView';
import { PageHeader } from '@/components/admin/PageHeader';
import { TrendChart } from '@/components/charts/SimpleCharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LoadState } from '@/components/learner/LoadState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { Select } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import type { CourseReportRow, SalesRow, TimelineRow } from '@/lib/admin-api';
import { ADMIN_NAV_ITEMS } from '@/lib/admin-nav';
import { dayLabel, formatDate, formatMonth } from '@/lib/catalog-format';
import { daysAgo } from '@/lib/date-field';
import { useApi } from '@/lib/use-api';

/** One column, for the table and the file. `money` values are paise, and rupees in the file. */
interface ReportColumn<T> {
  header: string;
  value: (row: T) => string | number;
  kind?: 'money' | 'percent';
}

/** ₹8.7L style amounts for the side of a chart. */
function shortRupees(paise: number): string {
  const rupees = paise / 100;
  const [size, unit] =
    rupees >= 1e7 ? [1e7, 'Cr'] : rupees >= 1e5 ? [1e5, 'L'] : rupees >= 1e3 ? [1e3, 'K'] : [1, ''];
  return `₹${Number((rupees / size).toFixed(1))}${unit}`;
}

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function Report<T>({
  path,
  fileName,
  columns,
  rowKey,
  totals = false,
  empty,
  chart,
}: {
  path: string;
  fileName: string;
  columns: ReportColumn<T>[];
  rowKey: (row: T) => string;
  /** Adds up the number columns in a last row of the table. */
  totals?: boolean;
  empty: string;
  chart?: (rows: T[]) => React.ReactNode;
}) {
  const { data, error, reload } = useApi<{ rows: T[] }>(path);
  if (!data) return <LoadState error={error} onRetry={reload} />;
  if (data.rows.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-8 w-8" aria-hidden="true" />}
        title="Nothing to show"
        description={empty}
      />
    );
  }

  const show = (column: ReportColumn<T>, value: string | number) => {
    if (typeof value === 'string') return value;
    if (column.kind === 'money') return formatInrFromPaise(value);
    return column.kind === 'percent' ? `${value}%` : value.toLocaleString('en-IN');
  };
  const rows = data.rows.map((row) => ({ id: rowKey(row), cells: columns.map((c) => c.value(row)) }));
  const total = {
    id: 'total',
    cells: columns.map((_, i) =>
      i === 0 ? 'Total' : rows.reduce((sum, row) => sum + Number(row.cells[i]), 0),
    ),
  };

  const exportCsv = () =>
    download(
      fileName,
      toCsv([
        columns.map((c) => `${c.header}${c.kind ? { money: ' (INR)', percent: ' (%)' }[c.kind] : ''}`),
        ...rows.map((row) =>
          row.cells.map((v, i) =>
            columns[i].kind === 'money' && typeof v === 'number' ? v / 100 : v,
          ),
        ),
      ]),
    );

  return (
    <>
      {chart?.(data.rows)}
      <Card flush className="overflow-hidden">
        <div className="flex justify-end border-b border-[var(--border-subtle)] px-5 py-3">
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Download className="h-4 w-4" aria-hidden="true" />}
            onClick={exportCsv}
          >
            Export CSV
          </Button>
        </div>
        <DataTable
          dense
          columns={columns.map((column, i) => ({
            header: column.header,
            right: i > 0 && typeof rows[0].cells[i] === 'number',
            cell: (row: (typeof rows)[number]) => (
              <span
                className={
                  i === 0 || row.id === 'total' ? 'font-semibold text-[var(--text-heading)]' : ''
                }
              >
                {show(column, row.cells[i])}
              </span>
            ),
          }))}
          rows={totals ? [...rows, total] : rows}
        />
      </Card>
    </>
  );
}

const TABS = [
  { id: 'timeline', label: 'Over time' },
  { id: 'sales', label: 'Sales' },
  { id: 'courses', label: 'Courses' },
] as const;

const PRESETS = [7, 30, 90, 365];

type Group = 'day' | 'week' | 'month';

function periodLabel(group: Group, period: string): string {
  if (group === 'month') return formatMonth(`${period}T00:00:00+05:30`);
  const date = formatDate(`${period}T00:00:00+05:30`);
  return group === 'week' ? `Week of ${date}` : date;
}

const timelineColumns = (group: Group): ReportColumn<TimelineRow>[] => [
  { header: 'Period', value: (r) => periodLabel(group, r.period) },
  { header: 'Paid orders', value: (r) => r.orders },
  { header: 'Revenue', kind: 'money', value: (r) => r.revenuePaise },
  { header: 'Coupon discounts', kind: 'money', value: (r) => r.discountPaise },
  { header: 'Enrollments', value: (r) => r.enrollments },
  { header: 'New students', value: (r) => r.newLearners },
];

const salesColumns: ReportColumn<SalesRow>[] = [
  { header: 'Item', value: (r) => r.title },
  { header: 'Type', value: (r) => (r.type === 'bundle' ? 'Bundle' : 'Course') },
  { header: 'Paid orders', value: (r) => r.orders },
  { header: 'Revenue', kind: 'money', value: (r) => r.revenuePaise },
  { header: 'Coupon discounts', kind: 'money', value: (r) => r.discountPaise },
];

const courseColumns: ReportColumn<CourseReportRow>[] = [
  { header: 'Course', value: (r) => r.title },
  { header: 'Joined', value: (r) => r.joined },
  { header: 'Purchase', value: (r) => r.purchase },
  { header: 'Bundle', value: (r) => r.bundle },
  { header: 'Free', value: (r) => r.free },
  { header: 'By admin', value: (r) => r.granted },
  { header: 'Finished', value: (r) => r.completed },
  {
    header: 'Completion',
    kind: 'percent',
    value: (r) => (r.joined ? Math.floor((r.completed / r.joined) * 100) : 0),
  },
];

const explanations: Record<(typeof TABS)[number]['id'], string> = {
  timeline: 'Revenue counts on the day the payment arrived. Weeks start on Monday.',
  sales: 'Orders paid in this period, by what was bought.',
  courses:
    'Students who joined in this period, how they joined, and how many of them have finished the course by now.',
};

export default function AdminReportsPage() {
  const [tab, setTab] = React.useState<(typeof TABS)[number]['id']>('timeline');
  const [range, setRange] = React.useState(() => ({ from: daysAgo(29), to: daysAgo(0) }));
  const [group, setGroup] = React.useState<Group>('day');

  // Checked here as well, so a half-changed range asks for a correction instead of failing.
  const days = (Date.parse(range.to) - Date.parse(range.from)) / 86_400_000 + 1;
  const problem = !(days >= 1)
    ? 'Choose a first day that is before the last day.'
    : days > 731
      ? 'Choose a range of up to two years.'
      : null;
  const preset = PRESETS.find((n) => range.from === daysAgo(n - 1) && range.to === daysAgo(0));
  const query = `from=${range.from}&to=${range.to}`;
  const file = (name: string) => `jaskron-${name}-${range.from}-to-${range.to}.csv`;

  return (
    <DashboardShell title="Reports" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <PageHeader title="Reports" description={explanations[tab]} />

        <Card compact className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Select
            label="Period"
            value={preset ?? ''}
            onChange={(e) => setRange({ from: daysAgo(Number(e.target.value) - 1), to: daysAgo(0) })}
          >
            {!preset && (
              <option value="" disabled>
                Own dates
              </option>
            )}
            {PRESETS.map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </Select>
          <Input
            label="First day"
            type="date"
            max={range.to}
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
          <Input
            label="Last day"
            type="date"
            min={range.from}
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
          {tab === 'timeline' && (
            <Select
              label="One row per"
              value={group}
              onChange={(e) => setGroup(e.target.value as Group)}
            >
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
            </Select>
          )}
        </Card>

        <div className="flex overflow-x-auto border-b border-[var(--border-subtle)]" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={[
                'h-11 shrink-0 px-4 text-sm transition-colors duration-120',
                tab === t.id
                  ? 'border-b-2 border-[var(--orange-600)] font-semibold text-[var(--text-heading)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]',
              ].join(' ')}
            >
              {t.label}
            </button>
          ))}
        </div>

        {problem ? (
          <p role="alert" className="text-sm font-medium text-[#B91C1C]">
            {problem}
          </p>
        ) : tab === 'timeline' ? (
          <Report<TimelineRow>
            key="timeline"
            path={`/admin/reports/timeline?${query}&group=${group}`}
            fileName={file(`by-${group}`)}
            columns={timelineColumns(group)}
            rowKey={(r) => r.period}
            totals
            empty=""
            chart={(rows) => (
              <TrendChart
                wide
                title="Revenue"
                valueName="Revenue"
                empty="No payments arrived in this period."
                data={rows.map((r) => ({
                  label:
                    group === 'month' ? periodLabel(group, r.period) : dayLabel(r.period),
                  value: r.revenuePaise,
                }))}
                format={formatInrFromPaise}
                formatAxis={shortRupees}
              />
            )}
          />
        ) : tab === 'sales' ? (
          <Report<SalesRow>
            key="sales"
            path={`/admin/reports/sales?${query}`}
            fileName={file('sales')}
            columns={salesColumns}
            rowKey={(r) => r.id}
            empty="Nothing was sold in this period."
          />
        ) : (
          <Report<CourseReportRow>
            key="courses"
            path={`/admin/reports/courses?${query}`}
            fileName={file('courses')}
            columns={courseColumns}
            rowKey={(r) => r.id}
            empty="There are no courses yet."
          />
        )}
      </div>
    </DashboardShell>
  );
}
