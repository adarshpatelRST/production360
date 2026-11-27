import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  GitPullRequest,
  IndianRupee,
  ShoppingCart,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { formatDateShort, formatINR, formatNumber } from '../../utils/formatters';
import { StatusDistributionChart } from '../charts/StatusDistributionChart';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatCard } from '../ui/StatCard';
import { StatusBadge } from '../ui/StatusBadge';
import { DateRangeKey, isDateInRange } from './dashboardUtils';

interface StoreProcurementDashboardProps {
  dateRange: DateRangeKey;
  selectedCompanyId: string;
  selectedPlantId: string;
}

export const StoreProcurementDashboard: React.FC<StoreProcurementDashboardProps> = ({
  dateRange,
  selectedCompanyId,
  selectedPlantId,
}) => {
  const { data } = useAppState();
  const navigate = useNavigate();

  const matchScope = (companyId: string, plantId?: string) =>
    companyId === selectedCompanyId &&
    (selectedPlantId === 'all' || !plantId || plantId === selectedPlantId);

  const materials = data.rawMaterials.filter((m) =>
    matchScope(m.companyId, m.plantId)
  );
  const lowStockMaterials = materials.filter((m) => m.availableQty < m.reorderLevel);

  const pendingMaterialRequests = data.requests.filter(
    (r) =>
      matchScope(r.companyId, r.plantId) &&
      r.type === 'Material Request' &&
      (r.status === 'Submitted' || r.status === 'Pending Approval')
  );

  const pendingPurchaseRequestsCount =
    data.requests.filter(
      (r) =>
        matchScope(r.companyId, r.plantId) &&
        r.type === 'Purchase Request' &&
        (r.status === 'Submitted' || r.status === 'Pending Approval')
    ).length +
    data.purchaseRequests.filter(
      (pr) => matchScope(pr.companyId, pr.plantId) && pr.status === 'Pending'
    ).length;

  const totalInventoryValue = materials.reduce(
    (acc, m) => acc + m.availableQty * m.unitCostInr,
    0
  );

  const filteredMovements = useMemo(
    () =>
      data.stockMovements.filter(
        (sm) => matchScope(sm.companyId, sm.plantId) && isDateInRange(sm.movementDate, dateRange)
      ),
    [data.stockMovements, selectedCompanyId, selectedPlantId, dateRange]
  );

  const stockSegments = [
    {
      label: 'Healthy Stock (Above Reorder)',
      count: materials.filter(
        (m) => m.availableQty >= m.reorderLevel && m.qualityHoldQty === 0
      ).length,
      colorClass: 'bg-emerald-600',
      onClick: () => navigate('/inventory'),
    },
    {
      label: 'Sufficient (With QA Hold)',
      count: materials.filter(
        (m) => m.availableQty >= m.reorderLevel && m.qualityHoldQty > 0
      ).length,
      colorClass: 'bg-blue-600',
      onClick: () => navigate('/inventory'),
    },
    {
      label: 'Low Stock (Below Reorder)',
      count: lowStockMaterials.length,
      colorClass: 'bg-amber-500',
      onClick: () => navigate('/inventory'),
    },
  ];

  const movementBreakdown = [
    {
      label: 'Receipts (GRN)',
      count: filteredMovements.filter((m) => m.movementType === 'Receipt').length,
      colorClass: 'bg-emerald-600',
    },
    {
      label: 'Issues to Production',
      count: filteredMovements.filter((m) => m.movementType === 'Issue').length,
      colorClass: 'bg-[#0F2744]',
    },
    {
      label: 'Work-Order Reservations',
      count: filteredMovements.filter((m) => m.movementType === 'Reservation').length,
      colorClass: 'bg-blue-600',
    },
    {
      label: 'Unused Returns',
      count: filteredMovements.filter((m) => m.movementType === 'Return').length,
      colorClass: 'bg-amber-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 5 Clickable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          label="Total Raw Materials"
          value={materials.length}
          detail="Active inventory SKUs"
          icon={<Boxes className="w-4 h-4" />}
          onClick={() => navigate('/inventory')}
          actionLabel="Open inventory"
        />
        <StatCard
          label="Low-Stock Materials"
          value={lowStockMaterials.length}
          detail="Below defined reorder level"
          tone={lowStockMaterials.length > 0 ? 'critical' : 'positive'}
          icon={<AlertTriangle className="w-4 h-4" />}
          onClick={() => navigate('/inventory')}
          actionLabel="Review shortages"
        />
        <StatCard
          label="Pending Material Requests"
          value={pendingMaterialRequests.length}
          detail="Production issue requests"
          tone={pendingMaterialRequests.length > 0 ? 'warning' : 'positive'}
          icon={<GitPullRequest className="w-4 h-4" />}
          onClick={() => navigate('/requests?tab=pending')}
          actionLabel="Review requests"
        />
        <StatCard
          label="Pending Purchase Requests"
          value={pendingPurchaseRequestsCount}
          detail="Awaiting procurement approval"
          tone={pendingPurchaseRequestsCount > 0 ? 'warning' : 'neutral'}
          icon={<ShoppingCart className="w-4 h-4" />}
          onClick={() => navigate('/requests?tab=pending')}
          actionLabel="Review requests"
        />
        <StatCard
          label="Total Inventory Value"
          value={formatINR(totalInventoryValue)}
          detail="Available stock valuation"
          icon={<IndianRupee className="w-4 h-4" />}
          onClick={() => navigate('/inventory')}
          actionLabel="Inspect balances"
        />
      </div>

      {/* Stock Health & Movement Summary Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          className="h-full"
          title="Inventory Stock Health Summary"
          subtitle="Categorized across available stock, reorder thresholds, and QA holds"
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
            <StatusDistributionChart segments={stockSegments} unitLabel="SKUs" />
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Total Tracked SKUs</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {formatNumber(materials.length)} SKUs
              </span>
            </div>
          </div>
        </Card>

        <Card
          className="h-full"
          title="Stock Movement Activity Summary"
          subtitle="Breakdown by receipt, issue, reservation, and return transactions"
        >
          <div className="h-full flex flex-col justify-between gap-4">
            <StatusDistributionChart
              segments={movementBreakdown}
              unitLabel="movements"
            />
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Total Period Movements</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {formatNumber(filteredMovements.length)} movements
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Stock Movements Table */}
      <Card
        title="Recent Stock Movements"
        subtitle="Latest material receipts, reservations, production issues, and returns"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/inventory')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            All Inventory
          </Button>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Movement No.</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Handled By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredMovements.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => navigate('/inventory')}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                    {m.movementNumber}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                    {formatDateShort(m.movementDate)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{m.rawMaterialName}</div>
                    <div className="text-xs font-mono text-slate-500">
                      {m.rawMaterialCode}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={m.movementType}
                      toneOverride={
                        m.movementType === 'Receipt'
                          ? 'success'
                          : m.movementType === 'Return'
                          ? 'warning'
                          : 'info'
                      }
                    />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                    {formatNumber(m.quantity)} {m.unit}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {m.referenceNumber}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{m.performedBy}</td>
                </tr>
              ))}
              {filteredMovements.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No stock movements found for the selected date filter.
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
