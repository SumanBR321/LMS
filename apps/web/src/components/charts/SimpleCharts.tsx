'use client';

import * as React from 'react';
import { Card } from '@/components/ui/Card';

/** Series colours in order (theme.md 6.7). */
const COLORS = ['#22314F', '#EA580C', '#3F78B5', '#94A3B8', '#2F8F6B'];

function ChartCard({
  title,
  empty,
  chart,
  table,
}: {
  title: string;
  empty: string | false;
  chart: React.ReactNode;
  table: React.ReactNode;
}) {
  const [asTable, setAsTable] = React.useState(false);
  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-base font-semibold text-[var(--text-heading)]">{title}</h3>
        {!empty && (
          <button
            type="button"
            onClick={() => setAsTable((prev) => !prev)}
            className="text-xs font-medium text-[var(--text-link)] hover:underline"
          >
            {asTable ? 'View as chart' : 'View as table'}
          </button>
        )}
      </div>
      {empty ? (
        <p className="mt-4 text-sm text-[var(--text-secondary)]">{empty}</p>
      ) : asTable ? (
        <div className="mt-4 max-h-72 overflow-y-auto">{table}</div>
      ) : (
        chart
      )}
    </Card>
  );
}

const headRow = 'border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]';
const number = 'py-2 text-right font-medium tabular-nums text-[var(--text-heading)]';

/** One value per day, week or month, as a line. */
export function TrendChart({
  title,
  valueName,
  empty,
  data,
  format = String,
  formatAxis = format,
  wide = false,
}: {
  title: string;
  valueName: string;
  empty: string;
  data: { label: string; value: number }[];
  format?: (value: number) => string;
  formatAxis?: (value: number) => string;
  /** For a chart that fills the page instead of half of it. */
  wide?: boolean;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const width = wide ? 960 : 480;
  const height = wide ? 220 : 180;
  const padX = 40;
  const padY = 20;
  const labelEvery = Math.ceil(data.length / (wide ? 10 : 6));

  const y = (value: number) => height - padY - (value / max) * (height - padY * 2);
  const points = data.map((d, i) => ({
    ...d,
    x: padX + (i * (width - padX * 2)) / Math.max(data.length - 1, 1),
    y: y(d.value),
  }));

  return (
    <ChartCard
      title={title}
      empty={data.every((d) => d.value === 0) && empty}
      chart={
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="mt-4 w-full overflow-visible"
          role="img"
          aria-label={`${title}, as a line chart`}
        >
          {[0, max].map((value) => (
            <g key={value}>
              <line x1={padX} x2={width - padX} y1={y(value)} y2={y(value)} stroke="#E2E8F0" />
              <text
                x={padX - 8}
                y={y(value) + 4}
                textAnchor="end"
                className="fill-[var(--text-secondary)] text-[11px]"
              >
                {formatAxis(value)}
              </text>
            </g>
          ))}
          <polyline
            fill="none"
            stroke="#22314F"
            strokeWidth="2"
            points={points.map((p) => `${p.x},${p.y}`).join(' ')}
          />
          {points.map((p, i) => (
            <g key={i}>
              {p.value > 0 && (
                <circle cx={p.x} cy={p.y} r="3" fill="#EA580C">
                  <title>{`${p.label}: ${format(p.value)}`}</title>
                </circle>
              )}
              {i % labelEvery === 0 && (
                <text
                  x={p.x}
                  y={height - 2}
                  textAnchor="middle"
                  className="fill-[var(--text-secondary)] text-[11px]"
                >
                  {p.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      }
      table={
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className={headRow}>
              <th className="py-2">Period</th>
              <th className="py-2 text-right">{valueName}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {data.map((row, i) => (
              <tr key={i}>
                <td className="py-2 text-[var(--text-body)]">{row.label}</td>
                <td className={number}>{format(row.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    />
  );
}

export function CoursePerformanceDonut({ data }: { data: { title: string; count: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const gap = data.length > 1 ? 2 : 0;
  const segments = data.map((d, i) => ({
    ...d,
    color: COLORS[i % COLORS.length],
    sharePct: Math.round((d.count / total) * 100),
    length: (d.count / total) * circumference,
    start: (data.slice(0, i).reduce((sum, prev) => sum + prev.count, 0) / total) * circumference,
  }));

  return (
    <ChartCard
      title="Course Performance"
      empty={total === 0 && 'Nobody joined a course in this period.'}
      chart={
        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
          <div className="relative h-36 w-36 shrink-0">
            <svg
              viewBox="0 0 140 140"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label="Share of new enrollments per course"
            >
              {segments.map((seg, i) => (
                <circle
                  key={i}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
                  strokeDasharray={`${Math.max(0, seg.length - gap)} ${circumference}`}
                  strokeDashoffset={-seg.start}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold tabular-nums text-[var(--text-heading)]">
                {total.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">Enrollments</span>
            </div>
          </div>
          <ul className="w-full min-w-0 space-y-2 text-xs">
            {segments.map((seg, i) => (
              <li key={i} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-[var(--text-body)]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span>{seg.title}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-[var(--text-heading)]">
                  {seg.sharePct}% ({seg.count})
                </span>
              </li>
            ))}
          </ul>
        </div>
      }
      table={
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className={headRow}>
              <th className="py-2">Course</th>
              <th className="py-2 text-right">Enrollments</th>
              <th className="py-2 text-right">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {segments.map((row, i) => (
              <tr key={i}>
                <td className="py-2 text-[var(--text-body)]">{row.title}</td>
                <td className={number}>{row.count}</td>
                <td className={number}>{row.sharePct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    />
  );
}
