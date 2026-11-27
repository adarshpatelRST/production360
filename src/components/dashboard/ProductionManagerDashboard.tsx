import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  sortProductionEntriesNewestFirst,
  useAppState,
} from '../../context/AppStateContext';
import {
  formatCreatedTime12h,
  formatDateShort,
  formatNumber,
  formatPercent,
  getLocalIsoDate,
} from '../../utils/formatters';
import { ProductionTrendChart } from '../charts/ProductionTrendChart';
import { StatusDistributionChart } from '../charts/StatusDistributionChart';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatCard } from '../ui/StatCard';
import { StatusBadge } from '../ui/StatusBadge';
import {
  buildProductionTrendPoints,
  DateRangeKey,
  isDateInRange,
} from './dashboardUtils';

interface ProductionManagerDashboardProps {
  dateRange: DateRangeKey;
  selectedCompanyId: string;
  selectedPlantId: string;
}

export const ProductionManagerDashboard: React.FC<ProductionManagerDashboardProps> = ({
  dateRange,
  selectedCompanyId,
  selectedPlantId,
}) => {
  const { data } = useAppState();
  const navigate = useNavigate();

  const matchScope = (companyId: string, plantId?: string) =>
    companyId === selectedCompanyId &&
    (selectedPlantId === 'all' || !plantId || plantId === selectedPlantId);

  const scopedShifts = data.shifts.filter((s) => matchScope(s.companyId, s.plantId));
  const scopedPlans = data.productionPlans.filter((p) =>
    matchScope(p.companyId, p.plantId)
  );
  const scopedWorkOrders = data.workOrders.filter((w) =>
    matchScope(w.companyId, w.plantId)
  );
  const scopedMaterials = data.rawMaterials.filter((m) =>
    matchScope(m.companyId, m.plantId)
  );

  const filteredEntries = useMemo(
    () =>
      sortProductionEntriesNewestFirst(
        data.productionEntries.filter(
          (e) => matchScope(e.companyId, e.plantId) && isDateInRange(e.entryDate, dateRange)
        )
      ),
    [data.productionEntries, selectedCompanyId, selectedPlantId, dateRange]
  );

  const todayTarget = scopedShifts
    .filter((s) => s.status === 'Active' || s.status === 'Upcoming')
    .reduce((a, s) => a + s.targetUnits, 0);

  const todayIso = getLocalIsoDate();
  const todayActual = data.productionEntries
    .filter((e) => matchScope(e.companyId, e.plantId) && e.entryDate === todayIso)
    .reduce((a, e) => a + e.goodQty, 0);

  const periodActual = filteredEntries.reduce((a, e) => a + e.goodQty, 0);
  const achievementPct = todayTarget > 0 ? (todayActual / todayTarget) * 100 : 0;

  const pendingWorkOrders = scopedWorkOrders.filter(
    (w) => w.status !== 'Completed' && w.status !== 'Cancelled'
  );
  const activePlans = scopedPlans.filter(
    (p) => p.status === 'In Progress' || p.status === 'At Risk' || p.status === 'Planned'
  );

  const trendPoints = useMemo(
    () => buildProductionTrendPoints(filteredEntries, Math.max(60, Math.round(todayTarget * 0.5))),
    [filteredEntries, todayTarget]
  );

  const lowStockCount = scopedMaterials.filter(
    (m) => m.availableQty < m.reorderLevel
  ).length;
  const healthyStockCount = scopedMaterials.length - lowStockCount;

  const materialHealthSegments = [
    {
      label: 'Sufficient Available Stock',
      count: healthyStockCount,
      colorClass: 'bg-emerald-600',
      onClick: () => navigate('/inventory'),
    },
    {
      label: 'Below Reorder Level',
      count: lowStockCount,
      colorClass: 'bg-amber-500',
      onClick: () => navigate('/inventory'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 5 Clickable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          label="Today's Production Target"
          value={formatNumber(todayTarget)}
          detail="Active & scheduled shift targets"
          icon={<Target className="w-4 h-4" />}
          onClick={() => navigate('/shifts')}
          actionLabel="View shift targets"
        />
        <StatCard
          label="Actual Production"
          value={formatNumber(dateRange === 'today' ? todayActual : periodActual)}
          detail={
            dateRange === 'today'
              ? 'Logged today'
              : `${filteredEntries.length} entries in range`
          }
          tone="positive"
          icon={<CheckCircle2 className="w-4 h-4" />}
          onClick={() => navigate('/work-orders')}
          actionLabel="Inspect work orders"
        />
        <StatCard
          label="Achievement Percentage"
          value={formatPercent(achievementPct)}
          detail={`${formatNumber(todayActual)} / ${formatNumber(todayTarget)} today`}
          tone={achievementPct >= 75 ? 'positive' : 'warning'}
          icon={<TrendingUp className="w-4 h-4" />}
          onClick={() => navigate('/reports')}
          actionLabel="Open analytics"
        />
        <StatCard
          label="Pending Work Orders"
          value={pendingWorkOrders.length}
          detail={`${scopedWorkOrders.filter((w) => w.status === 'On Hold').length} on hold`}
          tone={
            scopedWorkOrders.some((w) => w.status === 'On Hold') ? 'warning' : 'neutral'
          }
          icon={<ClipboardList className="w-4 h-4" />}
          onClick={() => navigate('/work-orders')}
          actionLabel="Manage work orders"
        />
        <StatCard
          label="Active Production Plans"
          value={activePlans.length}
          detail={`${activePlans.filter((p) => p.materialStatus === 'Shortage Detected').length} with material shortage`}
          tone={
            activePlans.some((p) => p.materialStatus === 'Shortage Detected')
              ? 'warning'
              : 'positive'
          }
          icon={<CalendarRange className="w-4 h-4" />}
          onClick={() => navigate('/production-planning')}
          actionLabel="Review plans"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          <Card
            className="h-full"
            title="Production Output Trend"
            subtitle="Daily good vs. rejected quantities against target baseline"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/reports')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Reports
              </Button>
            }
          >
            <ProductionTrendChart data={trendPoints} />
          </Card>
        </div>

        <div className="xl:col-span-4">
          <Card
            className="h-full"
            title="Material Availability Summary"
            subtitle="Raw material readiness across active plant stores"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/inventory')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Inventory
              </Button>
            }
          >
            <div className="h-full flex flex-col justify-between gap-4">
              <StatusDistributionChart
                segments={materialHealthSegments}
                unitLabel="materials"
              />
              <div className="pt-3 border-t border-slate-100 space-y-2">
                {scopedMaterials
                  .filter((m) => m.availableQty < m.reorderLevel)
                  .slice(0, 3)
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => navigate('/inventory')}
                      className="w-full text-left flex items-center justify-between text-xs py-1 hover:text-blue-700 cursor-pointer"
                    >
                      <span className="font-medium text-slate-800 truncate pr-2">
                        {m.code} · {m.name}
                      </span>
                      <span className="tabular-nums text-amber-700 font-medium shrink-0">
                        {formatNumber(m.availableQty)} / {formatNumber(m.reorderLevel)}{' '}
                        {m.baseUnit}
                      </span>
                    </button>
                  ))}
                {lowStockCount === 0 && (
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Low-Stock Alerts</span>
                    <span className="font-medium text-emerald-700">All materials sufficient</span>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Recent Production Activity */}
      <Card
        title="Recent Production Activity"
        subtitle="Work-order production entries recorded by assigned operators and shifts"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/work-orders')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            View Work Orders
          </Button>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Work Order</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Shift &amp; Operator</th>
                <th className="px-4 py-3 text-right">Good</th>
                <th className="px-4 py-3 text-right">Rejected</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredEntries.slice(0, 6).map((e) => (
                <tr
                  key={e.id}
                  onClick={() => navigate('/work-orders')}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                    <div>{formatDateShort(e.entryDate)}</div>
                    {formatCreatedTime12h(e.createdAt) && (
                      <div className="text-[11px] text-slate-400">
                        {formatCreatedTime12h(e.createdAt)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                    {e.workOrderNumber}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {e.productName}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {e.shiftName} · {e.operatorName}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700 font-medium">
                    {formatNumber(e.goodQty)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-red-700">
                    {formatNumber(e.rejectedQty)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold text-slate-900">
                    {formatNumber(e.totalQty)}
                  </td>
                </tr>
              ))}
              {filteredEntries.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No production activity found for the selected filter.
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
