import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  sortProductionEntriesNewestFirst,
  sortQualityInspectionsNewestFirst,
  useAppState,
} from '../../context/AppStateContext';
import {
  formatCreatedTime12h,
  formatDateShort,
  formatNumber,
  formatPercent,
} from '../../utils/formatters';
import { QualityTrendChart, QualityTrendPoint } from '../charts/QualityTrendChart';
import { StatusDistributionChart } from '../charts/StatusDistributionChart';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatCard } from '../ui/StatCard';
import { StatusBadge } from '../ui/StatusBadge';
import { DateRangeKey, isDateInRange } from './dashboardUtils';

interface QualityManagerDashboardProps {
  dateRange: DateRangeKey;
  selectedCompanyId: string;
  selectedPlantId: string;
}

export const QualityManagerDashboard: React.FC<QualityManagerDashboardProps> = ({
  dateRange,
  selectedCompanyId,
  selectedPlantId,
}) => {
  const { data } = useAppState();
  const navigate = useNavigate();

  const matchScope = (companyId: string, plantId?: string) =>
    companyId === selectedCompanyId &&
    (selectedPlantId === 'all' || !plantId || plantId === selectedPlantId);

  const allInspections = useMemo(
    () =>
      sortQualityInspectionsNewestFirst(
        data.qualityInspections.filter((q) => matchScope(q.companyId, q.plantId))
      ),
    [data.qualityInspections, selectedCompanyId, selectedPlantId]
  );

  const filteredInspections = useMemo(
    () => allInspections.filter((q) => isDateInRange(q.inspectionDate, dateRange)),
    [allInspections, dateRange]
  );

  const pendingInspections = filteredInspections.filter(
    (q) =>
      q.disposition === 'Pending' ||
      q.disposition === 'In Progress' ||
      q.disposition === 'Rework Required'
  );
  const approvedInspections = filteredInspections.filter(
    (q) => q.disposition === 'Passed' || q.disposition === 'Partially Passed'
  );

  // Completed production quantities still awaiting QA inspection (newest first)
  const awaitingProductionBatches = useMemo(() => {
    const scopedEntries = sortProductionEntriesNewestFirst(
      data.productionEntries.filter((pe) => matchScope(pe.companyId, pe.plantId))
    );
    return scopedEntries
      .map((pe) => {
        const inspectedSoFar = data.qualityInspections
          .filter((q) => q.productionEntryId === pe.id)
          .reduce((sum, q) => sum + q.inspectedQty, 0);
        return {
          entry: pe,
          awaitingQty: Math.max(0, pe.goodQty - inspectedSoFar),
        };
      })
      .filter((item) => item.awaitingQty > 0);
  }, [data.productionEntries, data.qualityInspections, selectedCompanyId, selectedPlantId]);

  const filteredAwaitingBatches = useMemo(
    () =>
      awaitingProductionBatches.filter((item) =>
        isDateInRange(item.entry.entryDate, dateRange)
      ),
    [awaitingProductionBatches, dateRange]
  );

  const totalInspected = filteredInspections.reduce((a, q) => a + q.inspectedQty, 0);
  const totalApproved = filteredInspections.reduce((a, q) => a + q.approvedQty, 0);
  const totalRejected = filteredInspections.reduce((a, q) => a + q.rejectedQty, 0);
  const totalRework = filteredInspections.reduce((a, q) => a + q.reworkQty, 0);

  const passPct = totalInspected > 0 ? (totalApproved / totalInspected) * 100 : 0;

  const trendPoints = useMemo<QualityTrendPoint[]>(() => {
    const map = new Map<string, { passed: number; rework: number; rejected: number }>();
    filteredInspections.forEach((q) => {
      const curr = map.get(q.inspectionDate) ?? {
        passed: 0,
        rework: 0,
        rejected: 0,
      };
      curr.passed += q.approvedQty;
      curr.rework += q.reworkQty;
      curr.rejected += q.rejectedQty;
      map.set(q.inspectionDate, curr);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        date,
        label: formatDateShort(date).replace(/,\s*\d{4}$/, '').replace(/\s+\d{4}$/, ''),
        passedQty: vals.passed,
        reworkQty: vals.rework,
        rejectedQty: vals.rejected,
      }));
  }, [filteredInspections]);

  const dispositionSegments = [
    {
      label: 'Passed (FG Eligible)',
      count: totalApproved,
      colorClass: 'bg-emerald-600',
      onClick: () => navigate('/quality'),
    },
    {
      label: 'Rework Required',
      count: totalRework,
      colorClass: 'bg-amber-500',
      onClick: () => navigate('/quality'),
    },
    {
      label: 'Rejected',
      count: totalRejected,
      colorClass: 'bg-red-600',
      onClick: () => navigate('/quality'),
    },
    {
      label: 'Pending / In Progress',
      count: filteredInspections
        .filter((q) => q.disposition === 'Pending' || q.disposition === 'In Progress')
        .reduce((a, q) => a + q.inspectedQty, 0),
      colorClass: 'bg-slate-400',
      onClick: () => navigate('/quality'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 5 Clickable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          label="Pending Inspections"
          value={pendingInspections.length + filteredAwaitingBatches.length}
          detail={`${pendingInspections.length} open records · ${filteredAwaitingBatches.length} production lots awaiting`}
          tone={
            pendingInspections.length + filteredAwaitingBatches.length > 0
              ? 'warning'
              : 'positive'
          }
          icon={<Clock className="w-4 h-4" />}
          onClick={() => navigate('/quality')}
          actionLabel="Open inspection queue"
        />
        <StatCard
          label="Approved Inspections"
          value={approvedInspections.length}
          detail={`${formatNumber(totalApproved)} units eligible for FG`}
          tone="positive"
          icon={<CheckCircle2 className="w-4 h-4" />}
          onClick={() => navigate('/finished-goods')}
          actionLabel="View finished goods"
        />
        <StatCard
          label="Rejected Quantities"
          value={formatNumber(totalRejected)}
          detail="Excluded from finished goods"
          tone={totalRejected > 0 ? 'critical' : 'neutral'}
          icon={<XCircle className="w-4 h-4" />}
          onClick={() => navigate('/quality')}
          actionLabel="Inspect defects"
        />
        <StatCard
          label="Rework Quantities"
          value={formatNumber(totalRework)}
          detail="Tracked separately for rework"
          tone={totalRework > 0 ? 'warning' : 'neutral'}
          icon={<RefreshCw className="w-4 h-4" />}
          onClick={() => navigate('/quality')}
          actionLabel="Track rework"
        />
        <StatCard
          label="Quality Pass Percentage"
          value={formatPercent(passPct)}
          detail={`${formatNumber(totalApproved)} / ${formatNumber(totalInspected)} inspected`}
          tone={passPct >= 90 ? 'positive' : 'warning'}
          icon={<ShieldCheck className="w-4 h-4" />}
          onClick={() => navigate('/quality')}
          actionLabel="Quality analytics"
        />
      </div>

      {/* Production Entries Pending QA Inspection */}
      <Card
        title="Production Entries Pending QA Inspection"
        subtitle="Completed production outputs from operators awaiting quality verification"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/quality')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Inspect Queue
          </Button>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Entry / Date</th>
                <th className="px-4 py-3">Product &amp; Work Order</th>
                <th className="px-4 py-3">Operator &amp; Shift</th>
                <th className="px-4 py-3">Supervisor Review</th>
                <th className="px-4 py-3 text-right">Good / Awaiting QA</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredAwaitingBatches.map(({ entry, awaitingQty }) => {
                const timeStr = formatCreatedTime12h(entry.createdAt);
                return (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {entry.entryNumber}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {formatDateShort(entry.entryDate)}
                        {timeStr ? ` · ${timeStr}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{entry.productName}</div>
                      <div className="text-xs font-mono text-slate-500">
                        {entry.workOrderNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-900">{entry.operatorName}</div>
                      <div className="text-slate-500">{entry.shiftName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={entry.reviewStatus} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs">
                      <span className="text-slate-600">{formatNumber(entry.goodQty)}</span>{' '}
                      /{' '}
                      <span className="font-semibold text-amber-700">
                        {formatNumber(awaitingQty)} awaiting
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/quality?inspectEntryId=${entry.id}`)}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {filteredAwaitingBatches.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-6 text-center text-xs text-slate-500"
                  >
                    No uninspected production entries found for the selected date filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Rejection Trend + Disposition Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <Card
            className="h-full"
            title="Rejection & Rework Trends"
            subtitle="Daily passed, rework, and rejected unit quantities"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/quality')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Quality Queue
              </Button>
            }
          >
            <QualityTrendChart data={trendPoints} />
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card
            className="h-full"
            title="Inspection Outcome Breakdown"
            subtitle="Passed vs. rework vs. rejected unit distribution"
          >
            <div className="h-full flex flex-col justify-between gap-4">
              <StatusDistributionChart
                segments={dispositionSegments}
                unitLabel="units"
              />
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Total Inspected Units</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatNumber(totalInspected)} units
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Recent Quality Activities */}
      <Card
        title="Recent Quality Activities"
        subtitle="Latest inspection records, defect classifications, and finished goods eligibility"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/quality')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Manage Inspections
          </Button>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Inspection</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Product &amp; Work Order</th>
                <th className="px-4 py-3">Defect</th>
                <th className="px-4 py-3 text-right">Pass / Rework / Rej</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredInspections.map((q) => (
                <tr
                  key={q.id}
                  onClick={() => navigate('/quality')}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {q.inspectionNumber}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {q.productionEntryNumber || q.referenceCode}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                    <div>{formatDateShort(q.inspectionDate)}</div>
                    {formatCreatedTime12h(q.createdAt) && (
                      <div className="text-[11px] text-slate-400">
                        {formatCreatedTime12h(q.createdAt)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{q.productName}</div>
                    <div className="text-xs font-mono text-slate-500">
                      {q.workOrderNumber || q.referenceCode}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{q.defectCategory}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-xs">
                    <span className="font-semibold text-emerald-700">
                      {formatNumber(q.approvedQty)}
                    </span>{' '}
                    / <span className="text-amber-700">{formatNumber(q.reworkQty)}</span> /{' '}
                    <span className="text-red-700">{formatNumber(q.rejectedQty)}</span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={q.disposition} />
                  </td>
                </tr>
              ))}
              {filteredInspections.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No quality inspections found for the selected date filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
