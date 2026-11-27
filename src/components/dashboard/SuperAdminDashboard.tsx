import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  ClipboardList,
  Factory,
  Package,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { formatNumber, formatPercent } from '../../utils/formatters';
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

interface SuperAdminDashboardProps {
  dateRange: DateRangeKey;
  selectedPlantId: string;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  dateRange,
  selectedPlantId,
}) => {
  const { data } = useAppState();
  const navigate = useNavigate();

  const matchPlant = (plantId?: string) =>
    selectedPlantId === 'all' || !plantId || plantId === selectedPlantId;

  const activeWorkOrders = useMemo(
    () =>
      data.workOrders.filter(
        (w) =>
          matchPlant(w.plantId) &&
          (w.status === 'In Progress' ||
            w.status === 'Ready for Production' ||
            w.status === 'Approved')
      ),
    [data.workOrders, selectedPlantId]
  );

  const filteredEntries = useMemo(
    () =>
      data.productionEntries.filter(
        (e) => matchPlant(e.plantId) && isDateInRange(e.entryDate, dateRange)
      ),
    [data.productionEntries, selectedPlantId, dateRange]
  );

  const trendPoints = useMemo(
    () => buildProductionTrendPoints(filteredEntries, 110),
    [filteredEntries]
  );

  const totalGoodPeriod = filteredEntries.reduce((a, e) => a + e.goodQty, 0);
  const totalRejectedPeriod = filteredEntries.reduce((a, e) => a + e.rejectedQty, 0);

  const scopedWorkOrders = data.workOrders.filter((w) => matchPlant(w.plantId));
  const statusSegments = [
    {
      label: 'In Progress',
      count: scopedWorkOrders.filter((w) => w.status === 'In Progress').length,
      colorClass: 'bg-blue-600',
      onClick: () => navigate('/work-orders'),
    },
    {
      label: 'Ready / Approved',
      count: scopedWorkOrders.filter(
        (w) =>
          w.status === 'Ready for Production' ||
          w.status === 'Approved' ||
          w.status === 'Pending Approval'
      ).length,
      colorClass: 'bg-slate-400',
      onClick: () => navigate('/work-orders'),
    },
    {
      label: 'On Hold',
      count: scopedWorkOrders.filter((w) => w.status === 'On Hold').length,
      colorClass: 'bg-amber-500',
      onClick: () => navigate('/work-orders'),
    },
    {
      label: 'Completed',
      count: scopedWorkOrders.filter((w) => w.status === 'Completed').length,
      colorClass: 'bg-emerald-600',
      onClick: () => navigate('/work-orders'),
    },
  ];

  const companyOverview = useMemo(
    () =>
      data.companies.map((comp) => {
        const compPlants = data.plants.filter((p) => p.companyId === comp.id);
        const compWOs = data.workOrders.filter((w) => w.companyId === comp.id);
        const compEntries = data.productionEntries.filter(
          (e) => e.companyId === comp.id && isDateInRange(e.entryDate, dateRange)
        );
        const compFG = data.finishedGoods.filter((f) => f.companyId === comp.id);

        const planned = compWOs.reduce((a, w) => a + w.plannedQty, 0);
        const goodInPeriod = compEntries.reduce((a, e) => a + e.goodQty, 0);
        const totalGoodAll = compWOs.reduce((a, w) => a + w.goodQty, 0);
        const achievement = planned > 0 ? (totalGoodAll / planned) * 100 : 0;
        const releasedFG = compFG.reduce((a, f) => a + f.availableReleasedQty, 0);

        return {
          company: comp,
          plantCount: compPlants.length,
          activeWOCount: compWOs.filter(
            (w) => w.status === 'In Progress' || w.status === 'Ready for Production'
          ).length,
          plannedQty: planned,
          goodInPeriod,
          achievement,
          releasedFG,
        };
      }),
    [data, dateRange]
  );

  return (
    <div className="space-y-6">
      {/* 5 Clickable Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          label="Total Companies"
          value={data.companies.length}
          detail={`${data.companies.filter((c) => c.status === 'Active').length} active organizations`}
          icon={<Building2 className="w-4 h-4" />}
          onClick={() => navigate('/companies-plants')}
          actionLabel="Manage companies"
        />
        <StatCard
          label="Total Plants"
          value={data.plants.length}
          detail="Across all manufacturing entities"
          icon={<Factory className="w-4 h-4" />}
          onClick={() => navigate('/companies-plants')}
          actionLabel="View plants"
        />
        <StatCard
          label="Total Users"
          value={data.users.length}
          detail={`${data.users.filter((u) => u.status === 'Active').length} active across 6 roles`}
          icon={<Users className="w-4 h-4" />}
          onClick={() => navigate('/users')}
          actionLabel="Manage users"
        />
        <StatCard
          label="Total Products"
          value={data.products.length}
          detail={`${data.boms.length} active BOM recipes`}
          icon={<Package className="w-4 h-4" />}
          onClick={() => navigate('/products')}
          actionLabel="View catalogue"
        />
        <StatCard
          label="Active Work Orders"
          value={activeWorkOrders.length}
          detail={`${formatNumber(totalGoodPeriod)} good · ${formatNumber(totalRejectedPeriod)} rejected`}
          tone="positive"
          icon={<ClipboardList className="w-4 h-4" />}
          onClick={() => navigate('/work-orders')}
          actionLabel="Inspect work orders"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          <Card
            className="h-full"
            title="Overall Production Summary"
            subtitle={`Good vs. rejected unit output reconciled from production entries (${filteredEntries.length} logs)`}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/reports')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Full Reports
              </Button>
            }
          >
            <ProductionTrendChart data={trendPoints} />
          </Card>
        </div>

        <div className="xl:col-span-4">
          <Card
            className="h-full"
            title="Work Order Status Summary"
            subtitle="Organization-wide order distribution"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/work-orders')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                All Orders
              </Button>
            }
          >
            <div className="h-full flex flex-col justify-between gap-4">
              <StatusDistributionChart
                segments={statusSegments}
                unitLabel="orders"
              />
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Total Scoped Orders</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatNumber(scopedWorkOrders.length)} orders
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Company-wise Production Overview */}
      <Card
        title="Company-Wise Production Overview"
        subtitle="Consolidated output, work-order progress, and quality-released stock by organization"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/companies-plants')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Company Directory
          </Button>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3 text-right">Plants</th>
                <th className="px-4 py-3 text-right">Active WOs</th>
                <th className="px-4 py-3 text-right">Planned Qty</th>
                <th className="px-4 py-3 text-right">Period Output</th>
                <th className="px-4 py-3 text-right">Achievement</th>
                <th className="px-4 py-3 text-right">Released FG</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {companyOverview.map((row) => (
                <tr
                  key={row.company.id}
                  onClick={() => navigate('/companies-plants')}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.company.name}</div>
                    <div className="text-xs text-slate-500">
                      {row.company.code} · {row.company.industry}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.plantCount}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {row.activeWOCount}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(row.plannedQty)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                    {formatNumber(row.goodInPeriod)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatPercent(row.achievement)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700 font-medium">
                    {formatNumber(row.releasedFG)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.company.status} />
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
