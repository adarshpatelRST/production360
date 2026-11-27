import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Filter,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { UserRole } from '../../types';
import { formatINR, formatNumber, formatPercent } from '../../utils/formatters';
import {
  buildReportPayload,
  computeAnalyticsSummary,
  exportReportToCSV,
  REPORT_DEFINITIONS,
  ReportDefinition,
  ReportFilters,
  ReportId,
  ReportRow,
} from '../../utils/reportBuilders';
import { AnalyticsBarChart } from '../../components/charts/AnalyticsBarChart';
import { AnalyticsLineChart } from '../../components/charts/AnalyticsLineChart';
import { AnalyticsPieChart } from '../../components/charts/AnalyticsPieChart';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

const REPORT_CATEGORIES: ReportDefinition['category'][] = [
  'Production',
  'Inventory & Sourcing',
  'Quality',
  'Finished Goods & Approvals',
];

const STATUS_FILTER_OPTIONS = [
  'Draft',
  'Planned',
  'Submitted',
  'Pending Approval',
  'Approved',
  'Partially Approved',
  'Ready for Production',
  'In Progress',
  'On Hold',
  'At Risk',
  'Completed',
  'Cancelled',
  'Active',
  'Inactive',
  'Sufficient',
  'Low Stock',
  'Out of Stock',
  'Passed',
  'Partially Passed',
  'Rework Required',
  'Pending',
  'Rejected',
  'Released',
  'Partial Hold',
  'Issue',
  'Receipt',
  'Reservation',
  'Return',
];

export const ReportsPage: React.FC = () => {
  const { data, currentUser, selectedCompanyId, selectedPlantId } = useAppState();
  const isSuperAdmin = currentUser?.role === UserRole.SUPER_ADMIN;

  const [activeReportId, setActiveReportId] = useState<ReportId>('production-summary');
  const [exportedMessage, setExportedMessage] = useState<string | null>(null);

  const [filters, setFilters] = useState<ReportFilters>({
    dateFrom: '',
    dateTo: '',
    companyId: isSuperAdmin ? 'all' : selectedCompanyId,
    plantId: selectedPlantId,
    productId: 'all',
    workOrderId: 'all',
    shiftId: 'all',
    status: 'all',
  });

  // Derived cascading dropdown options
  const plantOptions = useMemo(
    () =>
      data.plants.filter(
        (p) => filters.companyId === 'all' || p.companyId === filters.companyId
      ),
    [data.plants, filters.companyId]
  );

  const productOptions = useMemo(
    () =>
      data.products.filter(
        (p) => filters.companyId === 'all' || p.companyId === filters.companyId
      ),
    [data.products, filters.companyId]
  );

  const workOrderOptions = useMemo(
    () =>
      data.workOrders.filter(
        (w) =>
          (filters.companyId === 'all' || w.companyId === filters.companyId) &&
          (filters.plantId === 'all' || w.plantId === filters.plantId)
      ),
    [data.workOrders, filters.companyId, filters.plantId]
  );

  const shiftOptions = useMemo(
    () =>
      data.shifts.filter(
        (s) =>
          (filters.companyId === 'all' || s.companyId === filters.companyId) &&
          (filters.plantId === 'all' || s.plantId === filters.plantId)
      ),
    [data.shifts, filters.companyId, filters.plantId]
  );

  const summary = useMemo(
    () => computeAnalyticsSummary(data, filters),
    [data, filters]
  );

  const activeReportDef = useMemo(
    () =>
      REPORT_DEFINITIONS.find((r) => r.id === activeReportId) ??
      REPORT_DEFINITIONS[0],
    [activeReportId]
  );

  const reportPayload = useMemo(
    () => buildReportPayload(activeReportId, data, filters),
    [activeReportId, data, filters]
  );

  const tableColumns = useMemo<DataColumn<ReportRow>[]>(() => {
    return reportPayload.columns.map((col) => ({
      key: col.key,
      header: col.header,
      align: col.align ?? 'left',
      sortable: true,
      sortValue: (row) => row[col.key] ?? '',
      render: (row) => {
        const val = row[col.key];
        if (col.isBadge) {
          return <StatusBadge status={String(val ?? '—')} />;
        }
        if (col.isMono) {
          return (
            <span className="font-mono text-xs font-semibold text-slate-900">
              {String(val ?? '—')}
            </span>
          );
        }
        if (
          typeof val === 'number' &&
          (col.key === 'stockValue' || col.key === 'estReplenishmentCost')
        ) {
          return <span className="tabular-nums font-medium">{formatINR(val)}</span>;
        }
        if (typeof val === 'number') {
          return <span className="tabular-nums">{formatNumber(val)}</span>;
        }
        return <span className="text-slate-700">{String(val ?? '—')}</span>;
      },
    }));
  }, [reportPayload.columns]);

  const handleResetFilters = () => {
    setFilters({
      dateFrom: '',
      dateTo: '',
      companyId: isSuperAdmin ? 'all' : selectedCompanyId,
      plantId: 'all',
      productId: 'all',
      workOrderId: 'all',
      shiftId: 'all',
      status: 'all',
    });
  };

  const handleExport = () => {
    const filename = exportReportToCSV(activeReportDef, reportPayload);
    setExportedMessage(
      `Exported ${reportPayload.rows.length} rows for "${activeReportDef.title}" (${filename}).`
    );
  };

  const hasCustomFilters =
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    filters.plantId !== 'all' ||
    filters.productId !== 'all' ||
    filters.workOrderId !== 'all' ||
    filters.shiftId !== 'all' ||
    filters.status !== 'all' ||
    (isSuperAdmin && filters.companyId !== 'all');

  const achievementAboveTarget = summary.achievementPct >= 75;
  const qualityAboveBenchmark = summary.qualityPassPct >= 92;

  return (
    <div className="space-y-6">
      <PageHeader
        metaText="Output · Centralized Operational Analytics"
        title="Reports & Analytics"
        description="15 cross-module manufacturing, inventory, quality, finished goods, and approval reports reconciled live from operational state."
        actions={
          <Button
            variant="primary"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={handleExport}
          >
            Export Active Report CSV
          </Button>
        }
      />

      {exportedMessage && (
        <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportedMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportedMessage(null)}
            className="text-emerald-700 hover:underline font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Global 7-Dimension Filter Bar */}
      <Card
        title="Report Filters"
        subtitle="Filter all analytics KPIs, charts, and active report tables simultaneously"
        action={
          hasCustomFilters ? (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleResetFilters}
            >
              Reset Filters
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              <span>7 active dimensions</span>
            </span>
          )
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Date From
            </label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Date To
            </label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, dateTo: e.target.value }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Company
            </label>
            <select
              value={filters.companyId}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  companyId: e.target.value,
                  plantId: 'all',
                  workOrderId: 'all',
                  shiftId: 'all',
                  productId: 'all',
                }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">All Companies</option>
              {data.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Plant
            </label>
            <select
              value={filters.plantId}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  plantId: e.target.value,
                  workOrderId: 'all',
                  shiftId: 'all',
                }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">All Plants</option>
              {plantOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Product
            </label>
            <select
              value={filters.productId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, productId: e.target.value }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">All Products</option>
              {productOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Work Order
            </label>
            <select
              value={filters.workOrderId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, workOrderId: e.target.value }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">All Work Orders</option>
              {workOrderOptions.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.workOrderNumber} — {w.productName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Shift
            </label>
            <select
              value={filters.shiftId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, shiftId: e.target.value }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">All Shifts</option>
              {shiftOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Status
            </label>
            <select
              value={filters.status}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, status: e.target.value }))
              }
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">All Statuses</option>
              {STATUS_FILTER_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Executive Analytics Grid — All 11 Required Metrics with Trend Indicators */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard
            label="Total Planned Production"
            value={formatNumber(summary.totalPlanned)}
            detail="Target planned units"
            icon={<BarChart3 className="w-4 h-4" />}
          />
          <StatCard
            label="Actual Production"
            value={formatNumber(summary.actualProduction)}
            detail="Good + rejected units produced"
            icon={<ClipboardCheck className="w-4 h-4" />}
          />
          <StatCard
            label="Production Achievement"
            value={formatPercent(summary.achievementPct)}
            detail={
              achievementAboveTarget
                ? 'Trending on track vs 75% target'
                : 'Below 75% plan benchmark'
            }
            tone={achievementAboveTarget ? 'positive' : 'warning'}
            icon={
              achievementAboveTarget ? (
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              ) : (
                <TrendingDown className="w-4 h-4 text-amber-600" />
              )
            }
          />
          <StatCard
            label="Good Production Qty"
            value={formatNumber(summary.goodProduction)}
            detail="Cleared production units"
            tone="positive"
            icon={<CheckCircle2 className="w-4 h-4" />}
          />
          <StatCard
            label="Rejected Quantity"
            value={formatNumber(summary.rejectedQty)}
            detail="Scrap / rejected units"
            tone={summary.rejectedQty > 0 ? 'critical' : 'positive'}
            icon={<XCircle className="w-4 h-4" />}
          />
          <StatCard
            label="Rework Quantity"
            value={formatNumber(summary.reworkQty)}
            detail="Units queued for rework"
            tone={summary.reworkQty > 0 ? 'warning' : 'positive'}
            icon={<RefreshCw className="w-4 h-4" />}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            label="Quality Pass Percentage"
            value={formatPercent(summary.qualityPassPct)}
            detail={
              qualityAboveBenchmark
                ? 'Trending above 92% QA goal'
                : 'Watch: below 92% QA goal'
            }
            tone={qualityAboveBenchmark ? 'positive' : 'warning'}
            icon={
              qualityAboveBenchmark ? (
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-amber-600" />
              )
            }
          />
          <StatCard
            label="Material Consumption"
            value={formatNumber(summary.materialConsumption)}
            detail="Issued & consumed material units"
            icon={<Boxes className="w-4 h-4" />}
          />
          <StatCard
            label="Low-Stock Materials"
            value={summary.lowStockCount}
            detail={`Stock value ${formatINR(summary.totalInventoryValueInr)}`}
            tone={summary.lowStockCount > 0 ? 'warning' : 'positive'}
            icon={<AlertTriangle className="w-4 h-4" />}
          />
          <StatCard
            label="Pending Approvals"
            value={summary.pendingApprovalsCount}
            detail="Open requests & WO approvals"
            tone={summary.pendingApprovalsCount > 0 ? 'warning' : 'positive'}
            icon={<Clock className="w-4 h-4" />}
          />
          <StatCard
            label="Finished Goods Available"
            value={formatNumber(summary.finishedGoodsAvailable)}
            detail="Quality-released dispatch stock"
            tone="positive"
            icon={<PackageCheck className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* 15-Report Directory Selector */}
      <Card
        title="Select Report (15 Operational Reports)"
        subtitle="Switch between production, inventory, supplier, quality, finished goods, and approval reports"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {REPORT_CATEGORIES.map((category) => {
            const defs = REPORT_DEFINITIONS.filter((r) => r.category === category);
            return (
              <div key={category} className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {category}
                </div>
                <div className="flex flex-col gap-1.5">
                  {defs.map((def) => {
                    const isActive = def.id === activeReportId;
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => setActiveReportId(def.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer ${
                          isActive
                            ? 'bg-[#0F2744] text-white'
                            : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/80'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            isActive ? 'text-blue-200' : 'text-slate-400'
                          }`}
                        >
                          {String(def.number).padStart(2, '0')}
                        </span>
                        <span className="truncate">{def.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Active Report Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-slate-200 rounded-xl px-5 py-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Report {String(activeReportDef.number).padStart(2, '0')} · {activeReportDef.category}
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
            {activeReportDef.title}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">{activeReportDef.description}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-500 tabular-nums">
            {reportPayload.rows.length} rows
          </span>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* 3-Chart Visual Analytics Row (Bar Chart + Line Chart + Pie Chart) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card
          title={reportPayload.barChart.title}
          subtitle={reportPayload.barChart.subtitle}
          className="h-full"
        >
          <AnalyticsBarChart
            data={reportPayload.barChart.data}
            primaryLabel={reportPayload.barChart.primaryLabel}
            secondaryLabel={reportPayload.barChart.secondaryLabel}
            tertiaryLabel={reportPayload.barChart.tertiaryLabel}
            primaryColorClass={reportPayload.barChart.primaryColorClass}
            secondaryColorClass={reportPayload.barChart.secondaryColorClass}
            tertiaryColorClass={reportPayload.barChart.tertiaryColorClass}
            unitSuffix={reportPayload.barChart.unitSuffix}
          />
        </Card>

        <Card
          title={reportPayload.lineChart.title}
          subtitle={reportPayload.lineChart.subtitle}
          className="h-full"
        >
          <AnalyticsLineChart
            data={reportPayload.lineChart.data}
            primaryLabel={reportPayload.lineChart.primaryLabel}
            secondaryLabel={reportPayload.lineChart.secondaryLabel}
            strokeColor={reportPayload.lineChart.strokeColor}
            secondaryStrokeColor={reportPayload.lineChart.secondaryStrokeColor}
            unitSuffix={reportPayload.lineChart.unitSuffix}
          />
        </Card>

        <Card
          title={reportPayload.pieChart.title}
          subtitle={reportPayload.pieChart.subtitle}
          className="h-full"
        >
          <AnalyticsPieChart
            slices={reportPayload.pieChart.slices}
            centerLabel={reportPayload.pieChart.centerLabel}
            unitLabel={reportPayload.pieChart.unitLabel}
          />
        </Card>
      </div>

      {/* Active Report Data Table */}
      <DataTable
        rows={reportPayload.rows}
        columns={tableColumns}
        pageSize={10}
        searchPlaceholder={`Search inside ${activeReportDef.title}...`}
        searchPredicate={(row, q) =>
          Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q))
        }
        emptyTitle="No records match the active report filters"
        emptyDescription="Adjust the date range, company, plant, product, work order, shift, or status filter above."
        toolbarExtra={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        }
      />
    </div>
  );
};
