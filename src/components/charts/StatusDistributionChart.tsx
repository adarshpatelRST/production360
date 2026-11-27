import React from 'react';
import { formatNumber, formatPercent } from '../../utils/formatters';

export interface DistributionSegment {
  label: string;
  count: number;
  colorClass: string;
  onClick?: () => void;
}

interface StatusDistributionChartProps {
  segments: DistributionSegment[];
  unitLabel?: string;
  emptyMessage?: string;
}

export const StatusDistributionChart: React.FC<StatusDistributionChartProps> = ({
  segments,
  unitLabel = 'records',
  emptyMessage = 'No records in the selected scope.',
}) => {
  const total = segments.reduce((acc, s) => acc + s.count, 0);

  if (total === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">{emptyMessage}</div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stacked horizontal bar */}
      <div className="h-3 w-full rounded-md bg-slate-100 overflow-hidden flex">
        {segments
          .filter((s) => s.count > 0)
          .map((seg) => (
            <div
              key={seg.label}
              style={{ width: `${(seg.count / total) * 100}%` }}
              className={`${seg.colorClass} h-full transition-all duration-200`}
              title={`${seg.label}: ${seg.count}`}
            />
          ))}
      </div>

      {/* Breakdown rows */}
      <ul className="divide-y divide-slate-100">
        {segments.map((seg) => {
          const pct = (seg.count / total) * 100;
          const rowContent = (
            <div className="flex items-center justify-between gap-3 py-2 text-xs w-full">
              <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${seg.colorClass}`} />
                <span>{seg.label}</span>
              </span>
              <span className="tabular-nums text-slate-600">
                <span className="font-semibold text-slate-900">
                  {formatNumber(seg.count)}
                </span>{' '}
                {unitLabel} · {formatPercent(pct, 0)}
              </span>
            </div>
          );

          return (
            <li key={seg.label}>
              {seg.onClick ? (
                <button
                  type="button"
                  onClick={seg.onClick}
                  className="w-full text-left hover:bg-slate-50 px-1.5 -mx-1.5 rounded-md transition-colors cursor-pointer"
                >
                  {rowContent}
                </button>
              ) : (
                rowContent
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
