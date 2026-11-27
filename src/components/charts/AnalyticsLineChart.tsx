import React, { useState } from 'react';
import { formatNumber } from '../../utils/formatters';

export interface LineDatum {
  key: string;
  label: string;
  value: number;
  secondaryValue?: number;
}

interface AnalyticsLineChartProps {
  data: LineDatum[];
  primaryLabel: string;
  secondaryLabel?: string;
  strokeColor?: string;
  secondaryStrokeColor?: string;
  unitSuffix?: string;
  emptyMessage?: string;
}

export const AnalyticsLineChart: React.FC<AnalyticsLineChartProps> = ({
  data,
  primaryLabel,
  secondaryLabel,
  strokeColor = '#0F2744',
  secondaryStrokeColor = '#10B981',
  unitSuffix = '',
  emptyMessage = 'No trend data available for the selected filters.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  const width = 520;
  const height = 200;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxRaw = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );
  const step = maxRaw <= 10 ? 2 : maxRaw <= 100 ? 20 : maxRaw <= 500 ? 100 : 250;
  const yMax = Math.ceil(maxRaw / step) * step;
  const ticks = [0, Math.round(yMax * 0.5), yMax];

  const getX = (i: number) =>
    data.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (data.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / yMax) * plotH;

  const primaryPoints = data.map((d, i) => `${getX(i)},${getY(d.value)}`).join(' ');
  const secondaryPoints =
    secondaryLabel && data.some((d) => d.secondaryValue !== undefined)
      ? data.map((d, i) => `${getX(i)},${getY(d.secondaryValue ?? 0)}`).join(' ')
      : null;

  const areaPath =
    data.length > 1
      ? `M ${getX(0)},${padTop + plotH} L ${data
          .map((d, i) => `${getX(i)},${getY(d.value)}`)
          .join(' L ')} L ${getX(data.length - 1)},${padTop + plotH} Z`
      : '';

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-0.5 rounded-full"
              style={{ backgroundColor: strokeColor }}
            />
            <span>{primaryLabel}</span>
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-0.5 rounded-full border-t-2 border-dashed"
                style={{ borderColor: secondaryStrokeColor }}
              />
              <span>{secondaryLabel}</span>
            </span>
          )}
        </div>
        {hovered && (
          <div className="text-xs font-medium text-slate-800 tabular-nums">
            {hovered.label}: {formatNumber(hovered.value)}
            {unitSuffix}
            {secondaryLabel && hovered.secondaryValue !== undefined
              ? ` · ${secondaryLabel}: ${formatNumber(hovered.secondaryValue)}${unitSuffix}`
              : ''}
          </div>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible">
          {ticks.map((t) => {
            const y = getY(t);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#F1F5F9"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] tabular-nums"
                >
                  {formatNumber(t)}
                </text>
              </g>
            );
          })}

          {areaPath && (
            <path d={areaPath} fill={strokeColor} fillOpacity="0.06" />
          )}

          {secondaryPoints && (
            <polyline
              fill="none"
              stroke={secondaryStrokeColor}
              strokeWidth="2"
              strokeDasharray="4 4"
              points={secondaryPoints}
            />
          )}

          {data.length > 1 && (
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={primaryPoints}
            />
          )}

          {data.map((d, i) => {
            const cx = getX(i);
            const cy = getY(d.value);
            const isActive = hoveredIdx === i;
            return (
              <g
                key={d.key}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isActive ? 5.5 : 4}
                  fill="#FFFFFF"
                  stroke={strokeColor}
                  strokeWidth="2.5"
                />
                {secondaryLabel && d.secondaryValue !== undefined && (
                  <circle
                    cx={cx}
                    cy={getY(d.secondaryValue)}
                    r={3.5}
                    fill={secondaryStrokeColor}
                  />
                )}
                <text
                  x={cx}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] tabular-nums"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
