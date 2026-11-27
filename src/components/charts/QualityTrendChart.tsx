import React, { useState } from 'react';
import { formatNumber, formatPercent } from '../../utils/formatters';

export interface QualityTrendPoint {
  date: string;
  label: string;
  passedQty: number;
  reworkQty: number;
  rejectedQty: number;
}

interface QualityTrendChartProps {
  data: QualityTrendPoint[];
  emptyMessage?: string;
}

export const QualityTrendChart: React.FC<QualityTrendChartProps> = ({
  data,
  emptyMessage = 'No inspection records for the selected period.',
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  const maxVal = Math.max(
    10,
    ...data.map((d) => d.passedQty + d.reworkQty + d.rejectedQty)
  );
  const yMax = Math.ceil(maxVal / 20) * 20;
  const ticks = [0, Math.round(yMax * 0.5), yMax];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
            <span>Passed</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
            <span>Rework</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-600" />
            <span>Rejected</span>
          </span>
        </div>
        {hoveredIndex !== null && data[hoveredIndex] && (() => {
          const p = data[hoveredIndex];
          const total = p.passedQty + p.reworkQty + p.rejectedQty;
          const rejRate = total > 0 ? (p.rejectedQty / total) * 100 : 0;
          return (
            <div className="text-xs text-slate-800 font-medium tabular-nums">
              {p.label}: {formatNumber(p.passedQty)} pass ·{' '}
              {formatNumber(p.reworkQty)} rework · {formatNumber(p.rejectedQty)} rej (
              {formatPercent(rejRate)} reject rate)
            </div>
          );
        })()}
      </div>

      <div className="relative h-56 flex items-end gap-2 pt-4 pb-7 pl-10 pr-2">
        <div className="absolute inset-x-0 top-4 bottom-7 pointer-events-none">
          {ticks.map((tick) => {
            const bottomPct = (tick / yMax) * 100;
            return (
              <div
                key={tick}
                style={{ bottom: `${bottomPct}%` }}
                className="absolute inset-x-0 flex items-center"
              >
                <span className="w-8 text-right pr-2 text-[11px] text-slate-400 tabular-nums">
                  {tick}
                </span>
                <div className="flex-1 border-b border-slate-100" />
              </div>
            );
          })}
        </div>

        <div className="relative z-10 flex-1 h-full flex items-end justify-around gap-2 sm:gap-4">
          {data.map((point, idx) => {
            const passPct = (point.passedQty / yMax) * 100;
            const reworkPct = (point.reworkQty / yMax) * 100;
            const rejPct = (point.rejectedQty / yMax) * 100;
            const isHovered = hoveredIndex === idx;

            return (
              <div
                key={point.date}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="relative flex-1 max-w-[56px] h-full flex flex-col justify-end items-center"
              >
                <div
                  className={`w-full max-w-[34px] flex flex-col-reverse rounded-t-md overflow-hidden transition-opacity ${
                    hoveredIndex !== null && !isHovered ? 'opacity-65' : 'opacity-100'
                  }`}
                  style={{ height: '100%', justifyContent: 'flex-start' }}
                >
                  {point.passedQty > 0 && (
                    <div
                      style={{ height: `${passPct}%` }}
                      className="w-full bg-emerald-600 transition-all duration-200"
                    />
                  )}
                  {point.reworkQty > 0 && (
                    <div
                      style={{ height: `${Math.max(1.5, reworkPct)}%` }}
                      className="w-full bg-amber-500 transition-all duration-200"
                    />
                  )}
                  {point.rejectedQty > 0 && (
                    <div
                      style={{ height: `${Math.max(1.5, rejPct)}%` }}
                      className="w-full bg-red-600 transition-all duration-200"
                    />
                  )}
                </div>

                <span className="absolute -bottom-6 text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
