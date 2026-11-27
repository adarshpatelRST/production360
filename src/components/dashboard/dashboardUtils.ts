import { ProductionEntry } from '../../types';
import { getLocalIsoDate, parseLocalDate } from '../../utils/formatters';
import { TrendPoint } from '../charts/ProductionTrendChart';

export type DateRangeKey = 'today' | '7d' | '30d' | 'all';

export const DEMO_TODAY = getLocalIsoDate();

export const DATE_RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: 'all', label: 'All Dates' },
];

export function isDateInRange(isoDate: string, range: DateRangeKey): boolean {
  if (!isoDate || range === 'all') return true;
  const normalized = isoDate.trim().slice(0, 10);
  const todayIso = getLocalIsoDate();
  if (range === 'today') return normalized === todayIso;

  const targetDate = parseLocalDate(normalized);
  const todayDate = parseLocalDate(todayIso);
  if (!targetDate || !todayDate) return true;

  const targetUtc = Date.UTC(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate()
  );
  const todayUtc = Date.UTC(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    todayDate.getDate()
  );
  const diffDays = Math.round((todayUtc - targetUtc) / (1000 * 60 * 60 * 24));
  if (range === '7d') return diffDays >= 0 && diffDays <= 6;
  if (range === '30d') return diffDays >= 0 && diffDays <= 29;
  return true;
}

export function buildProductionTrendPoints(
  entries: ProductionEntry[],
  dailyTargetPerDay = 90
): TrendPoint[] {
  const byDate = new Map<string, { goodQty: number; rejectedQty: number }>();

  entries.forEach((e) => {
    const prev = byDate.get(e.entryDate) ?? { goodQty: 0, rejectedQty: 0 };
    byDate.set(e.entryDate, {
      goodQty: prev.goodQty + e.goodQty,
      rejectedQty: prev.rejectedQty + e.rejectedQty,
    });
  });

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, totals]) => {
      const d = parseLocalDate(date);
      const label = !d
        ? date
        : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(d);
      return {
        date,
        label,
        goodQty: totals.goodQty,
        rejectedQty: totals.rejectedQty,
        targetQty: dailyTargetPerDay,
      };
    });
}
