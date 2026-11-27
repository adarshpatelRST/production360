import React, { useState } from 'react';
import { formatNumber } from '../../utils/formatters';

export interface TrendPoint {
  date: string;
  label: string;
  goodQty: number;
  rejectedQty: number;
  targetQty?: number;
}

interface ProductionTrendChartProps {
  data: TrendPoint[];
  emptyMessage?: string;
}

export const ProductionTrendChart: React.FC<ProductionTrendChartProps> = ({
  data,
  emptyMessage = 'No production entries logged for the selected date range.',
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
    ...data.map((d) => Math.max(d.goodQty + d.rejectedQty, d.targetQty ?? 0))
  );
  // Round ceiling cleanly
  const yMax = Math.ceil(maxVal / 20) * 20;
  const ticks = [0, Math.round(yMax * 0.5), yMax];

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0F2744]" />
            <span>Good Output</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
            <span>Rejected</span>
          </span>
          {data.some((d) => (d.targetQty ?? 0) > 0) && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t-2 border-dashed border-blue-600" />
              <span>Daily Target</span>
            </span>
          )}
        </div>
        {hoveredIndex !== null && data[hoveredIndex] && (
          <div className="text-xs text-slate-800 font-medium tabular-nums">
            {data[hoveredIndex].label}: {formatNumber(data[hoveredIndex].goodQty)} good ·{' '}
            {formatNumber(data[hoveredIndex].rejectedQty)} rejected
          </div>
        )}
      </div>

      {/* Chart Area */}
      <div className="relative h-56 flex items-end gap-2 pt-4 pb-7 pl-10 pr-2">
        {/* Horizontal Gridlines & Y-Axis Labels */}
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

        {/* Bars */}
        <div className="relative z-10 flex-1 h-full flex items-end justify-around gap-2 sm:gap-4">
          {data.map((point, idx) => {
            const goodPct = (point.goodQty / yMax) * 100;
            const rejPct = (point.rejectedQty / yMax) * 100;
            const targetPct = point.targetQty ? (point.targetQty / yMax) * 100 : 0;
            const isHovered = hoveredIndex === idx;

            return (
              <div
                key={point.date}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="relative flex-1 max-w-[56px] h-full flex flex-col justify-end items-center group"
              >
                {targetPct > 0 && (
                  <div
                    style={{ bottom: `${Math.min(100, targetPct)}%` }}
                    className="absolute inset-x-0 border-t-2 border-dashed border-blue-600/80 pointer-events-none"
                    title={`Target: ${point.targetQty}`}
                  />
                )}

                <div
                  className={`w-full max-w-[34px] flex flex-col-reverse rounded-t-md overflow-hidden transition-opacity ${
                    hoveredIndex !== null && !isHovered ? 'opacity-65' : 'opacity-100'
                  }`}
                  style={{ height: '100%', justifyContent: 'flex-start' }}
                >
                  <div
                    style={{ height: `${goodPct}%` }}
                    className="w-full bg-[#0F2744] transition-all duration-200"
                  />
                  {point.rejectedQty > 0 && (
                    <div
                      style={{ height: `${Math.max(1.5, rejPct)}%` }}
                      className="w-full bg-red-500 transition-all duration-200"
                    />
                  )}
                </div>

                {/* X-axis label */}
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
