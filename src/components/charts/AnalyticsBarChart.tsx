import React, { useState } from 'react';
import { formatNumber } from '../../utils/formatters';

export interface BarDatum {
  key: string;
  label: string;
  primary: number;
  secondary?: number;
  tertiary?: number;
}

interface AnalyticsBarChartProps {
  data: BarDatum[];
  primaryLabel: string;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  primaryColorClass?: string;
  secondaryColorClass?: string;
  tertiaryColorClass?: string;
  unitSuffix?: string;
  emptyMessage?: string;
}

export const AnalyticsBarChart: React.FC<AnalyticsBarChartProps> = ({
  data,
  primaryLabel,
  secondaryLabel,
  tertiaryLabel,
  primaryColorClass = 'bg-[#0F2744]',
  secondaryColorClass = 'bg-emerald-600',
  tertiaryColorClass = 'bg-amber-500',
  unitSuffix = '',
  emptyMessage = 'No data available for the selected filters.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  const maxRaw = Math.max(
    1,
    ...data.map((d) => Math.max(d.primary, d.secondary ?? 0, d.tertiary ?? 0))
  );
  const step = maxRaw <= 10 ? 2 : maxRaw <= 100 ? 20 : maxRaw <= 500 ? 100 : 250;
  const yMax = Math.ceil(maxRaw / step) * step;
  const ticks = [0, Math.round(yMax * 0.5), yMax];

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-sm ${primaryColorClass}`} />
            <span>{primaryLabel}</span>
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-sm ${secondaryColorClass}`} />
              <span>{secondaryLabel}</span>
            </span>
          )}
          {tertiaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-sm ${tertiaryColorClass}`} />
              <span>{tertiaryLabel}</span>
            </span>
          )}
        </div>
        {hovered && (
          <div className="text-xs font-medium text-slate-800 tabular-nums">
            {hovered.label}: {formatNumber(hovered.primary)}
            {unitSuffix}
            {secondaryLabel && hovered.secondary !== undefined
              ? ` · ${secondaryLabel}: ${formatNumber(hovered.secondary)}${unitSuffix}`
              : ''}
            {tertiaryLabel && hovered.tertiary !== undefined
              ? ` · ${tertiaryLabel}: ${formatNumber(hovered.tertiary)}${unitSuffix}`
              : ''}
          </div>
        )}
      </div>

      <div className="relative h-56 flex items-end pt-4 pb-8 pl-11 pr-2">
        <div className="absolute inset-x-0 top-4 bottom-8 pointer-events-none">
          {ticks.map((tick) => {
            const bottomPct = (tick / yMax) * 100;
            return (
              <div
                key={tick}
                style={{ bottom: `${bottomPct}%` }}
                className="absolute inset-x-0 flex items-center"
              >
                <span className="w-9 text-right pr-2 text-[11px] text-slate-400 tabular-nums">
                  {formatNumber(tick)}
                </span>
                <div className="flex-1 border-b border-slate-100" />
              </div>
            );
          })}
        </div>

        <div className="relative z-10 flex-1 h-full flex items-end justify-around gap-2 sm:gap-3">
          {data.map((d, idx) => {
            const pPct = (d.primary / yMax) * 100;
            const sPct = d.secondary !== undefined ? (d.secondary / yMax) * 100 : 0;
            const tPct = d.tertiary !== undefined ? (d.tertiary / yMax) * 100 : 0;
            const dimmed = hoveredIdx !== null && hoveredIdx !== idx;

            return (
              <div
                key={d.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`relative flex-1 max-w-[76px] h-full flex items-end justify-center gap-1 transition-opacity ${
                  dimmed ? 'opacity-55' : 'opacity-100'
                }`}
              >
                <div
                  style={{ height: `${Math.max(d.primary > 0 ? 3 : 0, pPct)}%` }}
                  className={`flex-1 max-w-[20px] rounded-t ${primaryColorClass} transition-all duration-200`}
                  title={`${d.label} — ${primaryLabel}: ${formatNumber(d.primary)}${unitSuffix}`}
                />
                {secondaryLabel && d.secondary !== undefined && (
                  <div
                    style={{ height: `${Math.max(d.secondary > 0 ? 3 : 0, sPct)}%` }}
                    className={`flex-1 max-w-[20px] rounded-t ${secondaryColorClass} transition-all duration-200`}
                    title={`${d.label} — ${secondaryLabel}: ${formatNumber(d.secondary)}${unitSuffix}`}
                  />
                )}
                {tertiaryLabel && d.tertiary !== undefined && (
                  <div
                    style={{ height: `${Math.max(d.tertiary > 0 ? 3 : 0, tPct)}%` }}
                    className={`flex-1 max-w-[20px] rounded-t ${tertiaryColorClass} transition-all duration-200`}
                    title={`${d.label} — ${tertiaryLabel}: ${formatNumber(d.tertiary)}${unitSuffix}`}
                  />
                )}

                <span
                  title={d.label}
                  className="absolute -bottom-6 inset-x-0 text-center text-[11px] text-slate-500 truncate tabular-nums px-0.5"
                >
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
