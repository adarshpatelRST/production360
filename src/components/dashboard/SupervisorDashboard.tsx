import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  GitPullRequest,
  Target,
  Users,
} from 'lucide-react';
import {
  sortProductionEntriesNewestFirst,
  useAppState,
} from '../../context/AppStateContext';
import {
  formatCreatedTime12h,
  formatDateShort,
  formatNumber,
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

interface SupervisorDashboardProps {
  dateRange: DateRangeKey;
  selectedCompanyId: string;
  selectedPlantId: string;
}

export const SupervisorDashboard: React.FC<SupervisorDashboardProps> = ({
  dateRange,
  selectedCompanyId,
  selectedPlantId,
}) => {
  const { data, currentUser } = useAppState();
  const navigate = useNavigate();

  const matchScope = (companyId: string, plantId?: string) =>
    companyId === selectedCompanyId &&
    (selectedPlantId === 'all' || !plantId || plantId === selectedPlantId);

  const shifts = data.shifts.filter((s) => matchScope(s.companyId, s.plantId));
  const currentShift =
    shifts.find((s) => s.status === 'Active') ?? shifts[0];

  const assignedOperators = data.users.filter(
    (u) =>
      matchScope(u.companyId, u.plantId) &&
      u.role === 'Operator' &&
      u.status === 'Active'
  );

  const assignedWorkOrders = data.workOrders.filter(
    (w) =>
      matchScope(w.companyId, w.plantId) &&
      (!currentUser ||
        w.supervisorId === currentUser.id ||
        selectedPlantId === 'all')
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

  const pendingReviewEntries = useMemo(
    () =>
      sortProductionEntriesNewestFirst(
        data.productionEntries.filter(
          (e) =>
            matchScope(e.companyId, e.plantId) &&
            e.reviewStatus === 'Pending Review'
        )
      ),
    [data.productionEntries, selectedCompanyId, selectedPlantId]
  );

  // Active/scheduled WOs without an entry logged today
  const todayIso = getLocalIsoDate();
  const woIdsWithTodayEntry = new Set(
    data.productionEntries
      .filter((e) => e.entryDate === todayIso)
      .map((e) => e.workOrderId)
  );
  const pendingEntryWOs = assignedWorkOrders.filter(
    (w) =>
      (w.status === 'In Progress' || w.status === 'Ready for Production') &&
      !woIdsWithTodayEntry.has(w.id)
  );

  const pendingMaterialRequests = data.requests.filter(
    (r) =>
      matchScope(r.companyId, r.plantId) &&
      r.type === 'Material Request' &&
      (r.status === 'Submitted' || r.status === 'Pending Approval')
  );

  const trendPoints = useMemo(
    () =>
      buildProductionTrendPoints(
        filteredEntries,
        currentShift?.targetUnits ?? 90
      ),
    [filteredEntries, currentShift]
  );

  const woSegments = [
    {
      label: 'In Progress',
      count: assignedWorkOrders.filter((w) => w.status === 'In Progress').length,
      colorClass: 'bg-blue-600',
      onClick: () => navigate('/work-orders'),
    },
    {
      label: 'Ready for Production',
      count: assignedWorkOrders.filter((w) => w.status === 'Ready for Production').length,
      colorClass: 'bg-slate-400',
      onClick: () => navigate('/work-orders'),
    },
    {
      label: 'On Hold',
      count: assignedWorkOrders.filter((w) => w.status === 'On Hold').length,
      colorClass: 'bg-amber-500',
      onClick: () => navigate('/work-orders'),
    },
    {
      label: 'Completed',
      count: assignedWorkOrders.filter((w) => w.status === 'Completed').length,
      colorClass: 'bg-emerald-600',
      onClick: () => navigate('/work-orders'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 6 Clickable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          label="Current Shift"
          value={currentShift ? currentShift.name : 'No Active Shift'}
          detail={
            currentShift
              ? `${currentShift.startTime} – ${currentShift.endTime}`
              : 'Schedule shift'
          }
          icon={<Clock className="w-4 h-4" />}
          onClick={() => navigate('/shifts')}
          actionLabel="Open shift schedule"
        />
        <StatCard
          label="Assigned Operators"
          value={
            currentShift
              ? formatNumber(currentShift.assignedOperatorCount)
              : assignedOperators.length
          }
          detail={`${assignedOperators.length} active operators in roster`}
          icon={<Users className="w-4 h-4" />}
          onClick={() => navigate('/shifts')}
          actionLabel="View allocation"
        />
        <StatCard
          label="Assigned Work Orders"
          value={assignedWorkOrders.length}
          detail={`${assignedWorkOrders.filter((w) => w.status === 'In Progress').length} currently active`}
          icon={<ClipboardList className="w-4 h-4" />}
          onClick={() => navigate('/work-orders')}
          actionLabel="View work orders"
        />
        <StatCard
          label="Shift Target vs. Actual"
          value={
            currentShift
              ? `${formatNumber(currentShift.actualGoodUnits)} / ${formatNumber(currentShift.targetUnits)}`
              : '0 / 0'
          }
          detail={
            currentShift
              ? `${currentShift.actualRejectedUnits} rejected in active shift`
              : undefined
          }
          tone="positive"
          icon={<Target className="w-4 h-4" />}
          onClick={() => navigate('/shifts')}
          actionLabel="Inspect shift totals"
        />
        <StatCard
          label="Pending Production Entries"
          value={pendingReviewEntries.length}
          detail={`${pendingReviewEntries.length} awaiting review · ${pendingEntryWOs.length} active WOs without today's log`}
          tone={pendingReviewEntries.length > 0 ? 'warning' : 'positive'}
          icon={<ClipboardCheck className="w-4 h-4" />}
          onClick={() => navigate('/production-entries')}
          actionLabel="Review entries"
        />
        <StatCard
          label="Pending Material Requests"
          value={pendingMaterialRequests.length}
          detail="Awaiting Store review & issue"
          tone={pendingMaterialRequests.length > 0 ? 'warning' : 'positive'}
          icon={<GitPullRequest className="w-4 h-4" />}
          onClick={() => navigate('/requests')}
          actionLabel="Open requests queue"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          <Card
            className="h-full"
            title="Shift Production Trend"
            subtitle="Good vs. rejected units against shift target"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/shifts')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Shift Handover
              </Button>
            }
          >
            <ProductionTrendChart data={trendPoints} />
          </Card>
        </div>

        <div className="xl:col-span-4">
          <Card
            className="h-full"
            title="Assigned Work Order Status"
            subtitle="Live execution breakdown"
          >
            <div className="h-full flex flex-col justify-between gap-4">
              <StatusDistributionChart segments={woSegments} unitLabel="orders" />
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Total Assigned Orders</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatNumber(assignedWorkOrders.length)} orders
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Production Entries Pending Supervisor Review */}
      <Card
        title="Production Entries Pending Review"
        subtitle="Operator shift submissions awaiting supervisor verification"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/production-entries')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Open Review Queue
          </Button>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Entry / Date</th>
                <th className="px-4 py-3">Work Order &amp; Product</th>
                <th className="px-4 py-3">Operator &amp; Shift</th>
                <th className="px-4 py-3 text-right">Produced / Good / Rej</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pendingReviewEntries.slice(0, 8).map((entry) => {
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
                    <td className="px-4 py-3 text-right tabular-nums text-xs">
                      <span className="font-semibold text-slate-900">
                        {formatNumber(entry.totalQty)}
                      </span>{' '}
                      /{' '}
                      <span className="font-semibold text-emerald-700">
                        {formatNumber(entry.goodQty)}
                      </span>{' '}
                      /<span className="text-red-700"> {formatNumber(entry.rejectedQty)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={entry.reviewStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate('/production-entries')}
                      >
                        Review
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {pendingReviewEntries.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-6 text-center text-xs text-slate-500"
                  >
                    All submitted production entries have been reviewed.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Work Orders & Handover */}
      <Card
        title="Assigned Work Orders & Shift Handover Notes"
        subtitle={currentShift?.handoverNotes || 'Active shift handover status'}
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/work-orders')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            All Work Orders
          </Button>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Work Order</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Shift</th>
                <th className="px-4 py-3 text-right">Planned</th>
                <th className="px-4 py-3 text-right">Good</th>
                <th className="px-4 py-3 text-right">Remaining</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {assignedWorkOrders.map((w) => (
                <tr
                  key={w.id}
                  onClick={() => navigate('/work-orders')}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                    {w.workOrderNumber}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {w.productName}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{w.shiftName}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(w.plannedQty)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700 font-medium">
                    {formatNumber(w.goodQty)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatNumber(Math.max(0, w.plannedQty - w.goodQty))}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={w.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
