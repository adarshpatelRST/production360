import React, { useState } from 'react';
import { formatNumber, formatPercent } from '../../utils/formatters';

export interface PieSlice {
  label: string;
  value: number;
  color: string;
}

interface AnalyticsPieChartProps {
  slices: PieSlice[];
  centerLabel?: string;
  unitLabel?: string;
  emptyMessage?: string;
}

export const AnalyticsPieChart: React.FC<AnalyticsPieChartProps> = ({
  slices,
  centerLabel = 'Total',
  unitLabel = 'units',
  emptyMessage = 'No records in selected filters.',
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const activeSlices = slices.filter((s) => s.value > 0);
  const total = activeSlices.reduce((acc, s) => acc + s.value, 0);

  if (total === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const hoveredSlice = activeSlices.find((s) => s.label === hoveredLabel);

  return (
    <div className="h-full flex flex-col sm:flex-row items-center gap-6 py-2">
      <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 148 148" className="w-40 h-40 -rotate-90">
          {activeSlices.map((slice) => {
            const pct = slice.value / total;
            const dash = pct * circumference;
            const offset = -cumulative * circumference;
            cumulative += pct;
            const isHovered = hoveredLabel === slice.label;
            const dimmed = hoveredLabel !== null && !isHovered;

            return (
              <circle
                key={slice.label}
                cx="74"
                cy="74"
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth={isHovered ? 22 : 18}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
                opacity={dimmed ? 0.45 : 1}
                onMouseEnter={() => setHoveredLabel(slice.label)}
                onMouseLeave={() => setHoveredLabel(null)}
                className="transition-all duration-150 cursor-pointer"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-[11px] font-medium text-slate-500 truncate max-w-[92px]">
            {hoveredSlice ? hoveredSlice.label : centerLabel}
          </span>
          <span className="text-lg font-semibold text-slate-900 tabular-nums leading-tight">
            {formatNumber(hoveredSlice ? hoveredSlice.value : total)}
          </span>
          <span className="text-[10px] text-slate-400 tabular-nums">
            {hoveredSlice
              ? formatPercent((hoveredSlice.value / total) * 100, 0)
              : unitLabel}
          </span>
        </div>
      </div>

      <ul className="flex-1 w-full divide-y divide-slate-100">
        {slices.map((slice) => {
          const pct = total > 0 ? (slice.value / total) * 100 : 0;
          return (
            <li
              key={slice.label}
              onMouseEnter={() => setHoveredLabel(slice.label)}
              onMouseLeave={() => setHoveredLabel(null)}
              className="flex items-center justify-between gap-3 py-1.5 text-xs cursor-default"
            >
              <span className="inline-flex items-center gap-2 text-slate-700 font-medium truncate">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate">{slice.label}</span>
              </span>
              <span className="tabular-nums text-slate-600 shrink-0">
                <span className="font-semibold text-slate-900">
                  {formatNumber(slice.value)}
                </span>{' '}
                · {formatPercent(pct, 0)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
