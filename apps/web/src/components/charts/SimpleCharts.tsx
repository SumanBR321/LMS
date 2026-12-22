'use client';

import * as React from 'react';
import { Card } from '@/components/ui/Card';

export function EnrollmentsLineChart({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  const [asTable, setAsTable] = React.useState(false);
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const width = 480;
  const height = 180;
  const padX = 28;
  const padY = 20;

  const points = data.map((d, i) => {
    const x = padX + (i * (width - padX * 2)) / Math.max(data.length - 1, 1);
    const y = height - padY - (d.value / maxVal) * (height - padY * 2);
    return { ...d, x, y };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-base font-semibold text-[var(--text-heading)]">Enrollments Trend</h3>
        <button
          type="button"
          onClick={() => setAsTable((prev) => !prev)}
          className="text-xs font-medium text-[var(--text-link)] hover:underline"
        >
          {asTable ? 'View as chart' : 'View as table'}
        </button>
      </div>

      {asTable ? (
        <table className="mt-4 w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
              <th className="py-2">Month</th>
              <th className="py-2 text-right">Enrollments</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {data.map((row) => (
              <tr key={row.label}>
                <td className="py-2 text-[var(--text-body)]">{row.label}</td>
                <td className="py-2 text-right font-medium tabular-nums text-[var(--text-heading)]">
                  {row.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="mt-4">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" role="img" aria-label="Enrollments trend line chart">
            {[0.25, 0.5, 0.75, 1].map((frac) => {
              const y = height - padY - frac * (height - padY * 2);
              return (
                <line
                  key={frac}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              );
            })}
            <polyline
              fill="none"
              stroke="#22314F"
              strokeWidth="2"
              points={polylinePoints}
            />
            {points.map((p) => (
              <g key={p.label}>
                <circle cx={p.x} cy={p.y} r="3.5" fill="#EA580C" />
                <text
                  x={p.x}
                  y={height - 2}
                  textAnchor="middle"
                  className="fill-[#64748B] text-[11px]"
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </Card>
  );
}

export function CoursePerformanceDonut({
  data,
}: {
  data: { name: string; count: number; sharePct: number; color: string }[];
}) {
  const [asTable, setAsTable] = React.useState(false);
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;


  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-base font-semibold text-[var(--text-heading)]">Course Performance</h3>
        <button
          type="button"
          onClick={() => setAsTable((prev) => !prev)}
          className="text-xs font-medium text-[var(--text-link)] hover:underline"
        >
          {asTable ? 'View as chart' : 'View as table'}
        </button>
      </div>

      {asTable ? (
        <table className="mt-4 w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
              <th className="py-2">Course</th>
              <th className="py-2 text-right">Enrollments</th>
              <th className="py-2 text-right">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {data.map((row) => (
              <tr key={row.name}>
                <td className="py-2 text-[var(--text-body)]">{row.name}</td>
                <td className="py-2 text-right tabular-nums text-[var(--text-heading)]">{row.count}</td>
                <td className="py-2 text-right tabular-nums text-[var(--text-secondary)]">{row.sharePct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Course performance donut chart">
              {data.map((seg, i) => {
                const startPct = data.slice(0, i).reduce((sum, prev) => sum + prev.sharePct, 0);
                const segLength = (seg.sharePct / 100) * circumference;
                const dashOffset = -((startPct / 100) * circumference);
                return (
                  <circle
                    key={seg.name}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={`${Math.max(0, segLength - 2)} ${circumference}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold tabular-nums text-[var(--text-heading)]">
                {total.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">Enrollments</span>
            </div>
          </div>

          <ul className="w-full min-w-0 space-y-2 text-xs">
            {data.map((seg) => (
              <li key={seg.name} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-[var(--text-body)]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate">{seg.name}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-[var(--text-heading)]">
                  {seg.sharePct}% ({seg.count})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
