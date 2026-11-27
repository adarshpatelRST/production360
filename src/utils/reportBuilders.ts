import { DemoDataset } from '../data/mockData';
import { getLocalIsoDate } from './formatters';
import { UserRole } from '../types';
import { BarDatum } from '../components/charts/AnalyticsBarChart';
import { LineDatum } from '../components/charts/AnalyticsLineChart';
import { PieSlice } from '../components/charts/AnalyticsPieChart';

export type ReportId =
  | 'production-summary'
  | 'plan-vs-actual'
  | 'work-order-status'
  | 'product-wise'
  | 'plant-wise'
  | 'shift-wise'
  | 'operator-wise'
  | 'raw-material-stock'
  | 'low-stock'
  | 'material-consumption'
  | 'supplier'
  | 'quality-inspection'
  | 'rejection-rework'
  | 'finished-goods'
  | 'request-approval';

export interface ReportDefinition {
  id: ReportId;
  number: number;
  title: string;
  category:
    | 'Production'
    | 'Inventory & Sourcing'
    | 'Quality'
    | 'Finished Goods & Approvals';
  description: string;
}

export const REPORT_DEFINITIONS: ReportDefinition[] = [
  {
    id: 'production-summary',
    number: 1,
    title: 'Production Summary Report',
    category: 'Production',
    description: 'Consolidated daily and batch output across good, rejected, and target quantities.',
  },
  {
    id: 'plan-vs-actual',
    number: 2,
    title: 'Production Plan vs Actual Report',
    category: 'Production',
    description: 'Planned production targets compared against actual produced quantities and variance.',
  },
  {
    id: 'work-order-status',
    number: 3,
    title: 'Work Order Status Report',
    category: 'Production',
    description: 'Execution progress, supervisors, shifts, remaining units, and completion status.',
  },
  {
    id: 'product-wise',
    number: 4,
    title: 'Product-wise Production Report',
    category: 'Production',
    description: 'Planned vs good vs rejected output and yield percentages grouped by product.',
  },
  {
    id: 'plant-wise',
    number: 5,
    title: 'Plant-wise Production Report',
    category: 'Production',
    description: 'Multi-plant production throughput, achievement rates, and quality pass benchmarks.',
  },
  {
    id: 'shift-wise',
    number: 6,
    title: 'Shift-wise Production Report',
    category: 'Production',
    description: 'Shift target adherence, actual good units, rejections, and assigned crew sizes.',
  },
  {
    id: 'operator-wise',
    number: 7,
    title: 'Operator-wise Production Report',
    category: 'Production',
    description: 'Operator production entry logs, good output, rejected counts, and yield rates.',
  },
  {
    id: 'raw-material-stock',
    number: 8,
    title: 'Raw Material Stock Report',
    category: 'Inventory & Sourcing',
    description: 'Available, reserved, issued, and QA hold stock balances with valuation.',
  },
  {
    id: 'low-stock',
    number: 9,
    title: 'Low Stock Report',
    category: 'Inventory & Sourcing',
    description: 'Materials below minimum reorder level with shortfall quantities and supplier links.',
  },
  {
    id: 'material-consumption',
    number: 10,
    title: 'Material Consumption Report',
    category: 'Inventory & Sourcing',
    description: 'Material receipts, issues, reservations, returns, and adjustments by reference.',
  },
  {
    id: 'supplier',
    number: 11,
    title: 'Supplier Report',
    category: 'Inventory & Sourcing',
    description: 'Vendor delivery reliability, quality acceptance rates, and supplied material coverage.',
  },
  {
    id: 'quality-inspection',
    number: 12,
    title: 'Quality Inspection Report',
    category: 'Quality',
    description: 'Inspection outcomes across Passed, Partially Passed, Rework, Rejected, and Pending lots.',
  },
  {
    id: 'rejection-rework',
    number: 13,
    title: 'Rejection and Rework Report',
    category: 'Quality',
    description: 'Defect categories, rework queues, rejected unit counts, and loss percentages.',
  },
  {
    id: 'finished-goods',
    number: 14,
    title: 'Finished Goods Inventory Report',
    category: 'Finished Goods & Approvals',
    description: 'Quality-released finished stock, warehouse bins, held lots, and dispatch availability.',
  },
  {
    id: 'request-approval',
    number: 15,
    title: 'Request and Approval Report',
    category: 'Finished Goods & Approvals',
    description: 'Material, Purchase, Production, and Quality requests by status, priority, and ageing.',
  },
];

export interface ReportFilters {
  dateFrom: string;
  dateTo: string;
  companyId: string; // 'all' or company id
  plantId: string; // 'all' or plant id
  productId: string; // 'all' or product id
  workOrderId: string; // 'all' or workOrder id
  shiftId: string; // 'all' or shift id
  status: string; // 'all' or status string
}

export interface AnalyticsSummary {
  totalPlanned: number;
  actualProduction: number;
  achievementPct: number;
  goodProduction: number;
  rejectedQty: number;
  reworkQty: number;
  qualityPassPct: number;
  materialConsumption: number;
  lowStockCount: number;
  pendingApprovalsCount: number;
  finishedGoodsAvailable: number;
  totalInventoryValueInr: number;
}

export interface ReportColumnDef {
  key: string;
  header: string;
  align?: 'left' | 'right';
  isBadge?: boolean;
  isMono?: boolean;
}

export interface ReportRow {
  id: string;
  [key: string]: string | number;
}

export interface BuiltReportPayload {
  columns: ReportColumnDef[];
  rows: ReportRow[];
  barChart: {
    title: string;
    subtitle: string;
    data: BarDatum[];
    primaryLabel: string;
    secondaryLabel?: string;
    tertiaryLabel?: string;
    primaryColorClass?: string;
    secondaryColorClass?: string;
    tertiaryColorClass?: string;
    unitSuffix?: string;
  };
  lineChart: {
    title: string;
    subtitle: string;
    data: LineDatum[];
    primaryLabel: string;
    secondaryLabel?: string;
    strokeColor?: string;
    secondaryStrokeColor?: string;
    unitSuffix?: string;
  };
  pieChart: {
    title: string;
    subtitle: string;
    slices: PieSlice[];
    centerLabel: string;
    unitLabel: string;
  };
}

function inDateRange(date: string | undefined, from: string, to: string): boolean {
  if (!date) return true;
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

function matchCompany(companyId: string | undefined, filterCompanyId: string): boolean {
  return filterCompanyId === 'all' || !companyId || companyId === filterCompanyId;
}

function matchPlant(plantId: string | undefined, filterPlantId: string): boolean {
  return filterPlantId === 'all' || !plantId || plantId === filterPlantId;
}

function matchStatus(status: string | undefined, filterStatus: string): boolean {
  return filterStatus === 'all' || !status || status === filterStatus;
}

export function getFilteredDataset(data: DemoDataset, filters: ReportFilters) {
  const selectedWO =
    filters.workOrderId !== 'all'
      ? data.workOrders.find((w) => w.id === filters.workOrderId)
      : undefined;
  const selectedProduct =
    filters.productId !== 'all'
      ? data.products.find((p) => p.id === filters.productId)
      : undefined;
  const selectedShift =
    filters.shiftId !== 'all'
      ? data.shifts.find((s) => s.id === filters.shiftId)
      : undefined;

  const workOrders = data.workOrders.filter((w) => {
    if (!matchCompany(w.companyId, filters.companyId)) return false;
    if (!matchPlant(w.plantId, filters.plantId)) return false;
    if (filters.productId !== 'all' && w.productId !== filters.productId) return false;
    if (filters.workOrderId !== 'all' && w.id !== filters.workOrderId) return false;
    if (filters.shiftId !== 'all' && w.shiftId !== filters.shiftId) return false;
    if (!matchStatus(w.status, filters.status)) return false;
    if (!inDateRange(w.startDate, filters.dateFrom, filters.dateTo)) return false;
    return true;
  });

  const productionPlans = data.productionPlans.filter((p) => {
    if (!matchCompany(p.companyId, filters.companyId)) return false;
    if (!matchPlant(p.plantId, filters.plantId)) return false;
    if (filters.productId !== 'all' && p.productId !== filters.productId) return false;
    if (selectedWO && p.id !== selectedWO.planId) return false;
    if (!matchStatus(p.status, filters.status)) return false;
    if (!inDateRange(p.startDate, filters.dateFrom, filters.dateTo)) return false;
    return true;
  });

  const productionEntries = data.productionEntries.filter((e) => {
    if (!matchCompany(e.companyId, filters.companyId)) return false;
    if (!matchPlant(e.plantId, filters.plantId)) return false;
    if (
      filters.productId !== 'all' &&
      e.productId !== filters.productId &&
      e.productName !== selectedProduct?.name
    ) {
      return false;
    }
    if (filters.workOrderId !== 'all' && e.workOrderId !== filters.workOrderId) return false;
    if (filters.shiftId !== 'all' && e.shiftId !== filters.shiftId) return false;
    if (!inDateRange(e.entryDate, filters.dateFrom, filters.dateTo)) return false;
    if (
      filters.status !== 'all' &&
      e.reviewStatus !== filters.status &&
      (!selectedWO || selectedWO.status !== filters.status)
    ) {
      // Allow status filter if matching entry reviewStatus or linked WO status
      const linkedWO = data.workOrders.find((w) => w.id === e.workOrderId);
      if (linkedWO?.status !== filters.status) return false;
    }
    return true;
  });

  const shifts = data.shifts.filter((s) => {
    if (!matchCompany(s.companyId, filters.companyId)) return false;
    if (!matchPlant(s.plantId, filters.plantId)) return false;
    if (filters.shiftId !== 'all' && s.id !== filters.shiftId) return false;
    if (!matchStatus(s.status, filters.status)) return false;
    return true;
  });

  const rawMaterials = data.rawMaterials.filter((m) => {
    if (!matchCompany(m.companyId, filters.companyId)) return false;
    if (!matchPlant(m.plantId, filters.plantId)) return false;
    if (filters.status !== 'all') {
      const stockLabel =
        m.availableQty === 0
          ? 'Out of Stock'
          : m.availableQty < m.reorderLevel
          ? 'Low Stock'
          : 'Sufficient';
      if (m.status !== filters.status && stockLabel !== filters.status) return false;
    }
    return true;
  });

  const stockMovements = data.stockMovements.filter((sm) => {
    if (!matchCompany(sm.companyId, filters.companyId)) return false;
    if (!matchPlant(sm.plantId, filters.plantId)) return false;
    if (selectedWO && sm.referenceNumber !== selectedWO.workOrderNumber) return false;
    if (!inDateRange(sm.movementDate, filters.dateFrom, filters.dateTo)) return false;
    if (filters.status !== 'all' && sm.movementType !== filters.status) return false;
    return true;
  });

  const suppliers = data.suppliers.filter((s) => {
    if (!matchCompany(s.companyId, filters.companyId)) return false;
    if (!matchStatus(s.status, filters.status)) return false;
    return true;
  });

  const qualityInspections = data.qualityInspections.filter((q) => {
    if (!matchCompany(q.companyId, filters.companyId)) return false;
    if (!matchPlant(q.plantId, filters.plantId)) return false;
    if (
      filters.productId !== 'all' &&
      q.productId !== filters.productId &&
      q.productName !== selectedProduct?.name
    ) {
      return false;
    }
    if (
      filters.workOrderId !== 'all' &&
      q.workOrderId !== filters.workOrderId &&
      q.workOrderNumber !== selectedWO?.workOrderNumber &&
      q.referenceCode !== selectedWO?.workOrderNumber
    ) {
      return false;
    }
    if (!matchStatus(q.disposition, filters.status)) return false;
    if (!inDateRange(q.inspectionDate, filters.dateFrom, filters.dateTo)) return false;
    return true;
  });

  const finishedGoods = data.finishedGoods.filter((fg) => {
    if (!matchCompany(fg.companyId, filters.companyId)) return false;
    if (!matchPlant(fg.plantId, filters.plantId)) return false;
    if (filters.productId !== 'all' && fg.productId !== filters.productId) return false;
    if (
      filters.workOrderId !== 'all' &&
      fg.sourceWorkOrderNumber !== selectedWO?.workOrderNumber
    ) {
      return false;
    }
    if (!matchStatus(fg.releaseStatus, filters.status)) return false;
    if (!inDateRange(fg.productionDate, filters.dateFrom, filters.dateTo)) return false;
    return true;
  });

  const requests = data.requests.filter((r) => {
    if (!matchCompany(r.companyId, filters.companyId)) return false;
    if (!matchPlant(r.plantId, filters.plantId)) return false;
    if (
      filters.workOrderId !== 'all' &&
      r.relatedWorkOrderId !== filters.workOrderId &&
      r.relatedWorkOrderNumber !== selectedWO?.workOrderNumber
    ) {
      return false;
    }
    if (!matchStatus(r.status, filters.status)) return false;
    if (!inDateRange(r.submittedDate, filters.dateFrom, filters.dateTo)) return false;
    return true;
  });

  return {
    selectedShift,
    workOrders,
    productionPlans,
    productionEntries,
    shifts,
    rawMaterials,
    stockMovements,
    suppliers,
    qualityInspections,
    finishedGoods,
    requests,
  };
}

export function computeAnalyticsSummary(
  data: DemoDataset,
  filters: ReportFilters
): AnalyticsSummary {
  const scoped = getFilteredDataset(data, filters);

  const totalPlanned = scoped.workOrders.reduce((a, w) => a + w.plannedQty, 0);
  const goodProduction = scoped.workOrders.reduce((a, w) => a + w.goodQty, 0);
  const woRejected = scoped.workOrders.reduce((a, w) => a + w.rejectedQty, 0);
  const actualProduction = goodProduction + woRejected;
  const achievementPct = totalPlanned > 0 ? (goodProduction / totalPlanned) * 100 : 0;

  const totalInspected = scoped.qualityInspections.reduce((a, q) => a + q.inspectedQty, 0);
  const totalPassed = scoped.qualityInspections.reduce((a, q) => a + q.approvedQty, 0);
  const qaRejected = scoped.qualityInspections.reduce((a, q) => a + q.rejectedQty, 0);
  const reworkQty = scoped.qualityInspections.reduce((a, q) => a + q.reworkQty, 0);

  const rejectedQty = Math.max(woRejected, qaRejected);
  const qualityPassPct = totalInspected > 0 ? (totalPassed / totalInspected) * 100 : 0;

  const issuedMovements = scoped.stockMovements
    .filter((sm) => sm.movementType === 'Issue')
    .reduce((a, sm) => a + sm.quantity, 0);
  const materialConsumption =
    issuedMovements > 0
      ? issuedMovements
      : scoped.rawMaterials.reduce((a, m) => a + m.consumedQty, 0);

  const lowStockCount = scoped.rawMaterials.filter(
    (m) => m.availableQty < m.reorderLevel
  ).length;

  const pendingApprovalsCount =
    scoped.requests.filter(
      (r) => r.status === 'Submitted' || r.status === 'Pending Approval'
    ).length +
    scoped.workOrders.filter((w) => w.status === 'Pending Approval').length;

  const finishedGoodsAvailable = scoped.finishedGoods.reduce(
    (a, fg) => a + fg.availableReleasedQty,
    0
  );

  const totalInventoryValueInr = scoped.rawMaterials.reduce(
    (a, m) => a + m.availableQty * m.unitCostInr,
    0
  );

  return {
    totalPlanned,
    actualProduction,
    achievementPct,
    goodProduction,
    rejectedQty,
    reworkQty,
    qualityPassPct,
    materialConsumption,
    lowStockCount,
    pendingApprovalsCount,
    finishedGoodsAvailable,
    totalInventoryValueInr,
  };
}

function buildDailyOutputLineData(
  entries: DemoDataset['productionEntries']
): LineDatum[] {
  const byDate = new Map<string, { good: number; rejected: number }>();
  entries.forEach((e) => {
    const curr = byDate.get(e.entryDate) ?? { good: 0, rejected: 0 };
    curr.good += e.goodQty;
    curr.rejected += e.rejectedQty;
    byDate.set(e.entryDate, curr);
  });
  return Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, vals]) => ({
      key: date,
      label: date.slice(5),
      value: vals.good,
      secondaryValue: vals.rejected,
    }));
}

export function buildReportPayload(
  reportId: ReportId,
  data: DemoDataset,
  filters: ReportFilters
): BuiltReportPayload {
  const scoped = getFilteredDataset(data, filters);
  const plantNameMap = new Map(data.plants.map((p) => [p.id, p.name]));
  const plantCodeMap = new Map(data.plants.map((p) => [p.id, p.code]));
  const companyNameMap = new Map(data.companies.map((c) => [c.id, c.name]));
  const supplierNameMap = new Map(data.suppliers.map((s) => [s.id, s.name]));
  const dailyLine = buildDailyOutputLineData(scoped.productionEntries);

  switch (reportId) {
    case 'production-summary': {
      const totalGood = scoped.productionEntries.reduce((a, e) => a + e.goodQty, 0);
      const totalRej = scoped.productionEntries.reduce((a, e) => a + e.rejectedQty, 0);
      const byShift = new Map<string, { good: number; rej: number }>();
      scoped.productionEntries.forEach((e) => {
        const curr = byShift.get(e.shiftName) ?? { good: 0, rej: 0 };
        curr.good += e.goodQty;
        curr.rej += e.rejectedQty;
        byShift.set(e.shiftName, curr);
      });

      return {
        columns: [
          { key: 'entryNumber', header: 'Entry ID', isMono: true },
          { key: 'entryDate', header: 'Date' },
          { key: 'workOrderNumber', header: 'Work Order', isMono: true },
          { key: 'productName', header: 'Product' },
          { key: 'plantName', header: 'Plant' },
          { key: 'shiftName', header: 'Shift' },
          { key: 'operatorName', header: 'Operator' },
          { key: 'goodQty', header: 'Good Qty', align: 'right' },
          { key: 'rejectedQty', header: 'Rejected Qty', align: 'right' },
          { key: 'totalQty', header: 'Total Qty', align: 'right' },
          { key: 'reviewStatus', header: 'Review Status', isBadge: true },
        ],
        rows: scoped.productionEntries.map((e) => ({
          id: e.id,
          entryNumber: e.entryNumber,
          entryDate: e.entryDate,
          workOrderNumber: e.workOrderNumber,
          productName: e.productName,
          plantName: plantNameMap.get(e.plantId) ?? e.plantId,
          shiftName: e.shiftName,
          operatorName: e.operatorName,
          goodQty: e.goodQty,
          rejectedQty: e.rejectedQty,
          totalQty: e.totalQty,
          reviewStatus: e.reviewStatus,
        })),
        barChart: {
          title: 'Production Output by Shift',
          subtitle: 'Good vs rejected units recorded across active shifts',
          data: Array.from(byShift.entries()).map(([shift, v]) => ({
            key: shift,
            label: shift.replace(' Shift', ''),
            primary: v.good,
            secondary: v.rej,
          })),
          primaryLabel: 'Good Qty',
          secondaryLabel: 'Rejected Qty',
          primaryColorClass: 'bg-[#0F2744]',
          secondaryColorClass: 'bg-red-500',
        },
        lineChart: {
          title: 'Daily Production Trend',
          subtitle: 'Good output vs rejected units over selected dates',
          data: dailyLine,
          primaryLabel: 'Good Output',
          secondaryLabel: 'Rejected Units',
          strokeColor: '#0F2744',
          secondaryStrokeColor: '#EF4444',
        },
        pieChart: {
          title: 'Output Yield Split',
          subtitle: 'Share of good production vs rejected output',
          slices: [
            { label: 'Good Units', value: totalGood, color: '#059669' },
            { label: 'Rejected Units', value: totalRej, color: '#DC2626' },
          ],
          centerLabel: 'Produced',
          unitLabel: 'units',
        },
      };
    }

    case 'plan-vs-actual': {
      const planRows = scoped.productionPlans.map((plan) => {
        const linkedWOs = scoped.workOrders.filter((w) => w.planId === plan.id);
        const actual =
          linkedWOs.length > 0
            ? linkedWOs.reduce((a, w) => a + w.goodQty, 0)
            : plan.producedQty;
        const variance = actual - plan.plannedQty;
        const achPct =
          plan.plannedQty > 0 ? Math.round((actual / plan.plannedQty) * 1000) / 10 : 0;
        return {
          id: plan.id,
          planNumber: plan.planNumber,
          planName: plan.planName,
          plantName: plantNameMap.get(plan.plantId) ?? plan.plantId,
          productName: plan.productName,
          plannedQty: plan.plannedQty,
          actualQty: actual,
          variance,
          achievementPct: `${achPct}%`,
          materialStatus: plan.materialStatus,
          status: plan.status,
          startDate: plan.startDate,
          targetDate: plan.targetDate,
        };
      });

      const statusCounts = new Map<string, number>();
      planRows.forEach((p) =>
        statusCounts.set(p.status, (statusCounts.get(p.status) ?? 0) + 1)
      );

      return {
        columns: [
          { key: 'planNumber', header: 'Plan ID', isMono: true },
          { key: 'planName', header: 'Plan Name' },
          { key: 'plantName', header: 'Plant' },
          { key: 'productName', header: 'Product' },
          { key: 'plannedQty', header: 'Planned Qty', align: 'right' },
          { key: 'actualQty', header: 'Actual Good Qty', align: 'right' },
          { key: 'variance', header: 'Variance', align: 'right' },
          { key: 'achievementPct', header: 'Achievement %', align: 'right' },
          { key: 'materialStatus', header: 'Material Readiness', isBadge: true },
          { key: 'status', header: 'Plan Status', isBadge: true },
        ],
        rows: planRows,
        barChart: {
          title: 'Planned vs Actual Production by Plan',
          subtitle: 'Target quantity vs actual good units achieved',
          data: planRows.map((p) => ({
            key: p.id,
            label: p.planNumber.replace('PP-2026-', 'PP-'),
            primary: p.plannedQty,
            secondary: p.actualQty,
          })),
          primaryLabel: 'Planned Qty',
          secondaryLabel: 'Actual Good',
          primaryColorClass: 'bg-slate-400',
          secondaryColorClass: 'bg-[#0F2744]',
        },
        lineChart: {
          title: 'Daily Production Progress Trend',
          subtitle: 'Cumulative daily shop-floor output contributing to active plans',
          data: dailyLine,
          primaryLabel: 'Daily Good Output',
          secondaryLabel: 'Rejected Units',
        },
        pieChart: {
          title: 'Production Plan Status Breakdown',
          subtitle: 'Plans grouped by execution status',
          slices: [
            { label: 'In Progress', value: statusCounts.get('In Progress') ?? 0, color: '#2563EB' },
            { label: 'Planned', value: statusCounts.get('Planned') ?? 0, color: '#64748B' },
            { label: 'At Risk', value: statusCounts.get('At Risk') ?? 0, color: '#D97706' },
            { label: 'Completed', value: statusCounts.get('Completed') ?? 0, color: '#059669' },
            { label: 'Draft', value: statusCounts.get('Draft') ?? 0, color: '#CBD5E1' },
          ],
          centerLabel: 'Plans',
          unitLabel: 'plans',
        },
      };
    }

    case 'work-order-status': {
      const woRows = scoped.workOrders.map((w) => {
        const remaining = Math.max(0, w.plannedQty - w.goodQty);
        const pct =
          w.plannedQty > 0 ? Math.round((w.goodQty / w.plannedQty) * 1000) / 10 : 0;
        return {
          id: w.id,
          workOrderNumber: w.workOrderNumber,
          productName: w.productName,
          plantName: plantNameMap.get(w.plantId) ?? w.plantId,
          shiftName: w.shiftName,
          supervisorName: w.supervisorName,
          plannedQty: w.plannedQty,
          goodQty: w.goodQty,
          rejectedQty: w.rejectedQty,
          remainingQty: remaining,
          completionPct: `${pct}%`,
          dueDate: w.dueDate,
          priority: w.priority,
          status: w.status,
        };
      });

      const counts = (s: string) => woRows.filter((w) => w.status === s).length;

      return {
        columns: [
          { key: 'workOrderNumber', header: 'Work Order', isMono: true },
          { key: 'productName', header: 'Product' },
          { key: 'plantName', header: 'Plant' },
          { key: 'shiftName', header: 'Shift' },
          { key: 'supervisorName', header: 'Supervisor' },
          { key: 'plannedQty', header: 'Planned', align: 'right' },
          { key: 'goodQty', header: 'Good', align: 'right' },
          { key: 'rejectedQty', header: 'Rejected', align: 'right' },
          { key: 'remainingQty', header: 'Remaining', align: 'right' },
          { key: 'completionPct', header: 'Completion', align: 'right' },
          { key: 'status', header: 'Status', isBadge: true },
        ],
        rows: woRows,
        barChart: {
          title: 'Work Order Planned vs Good Output',
          subtitle: 'Comparison of planned target vs completed good quantity',
          data: woRows.map((w) => ({
            key: w.id,
            label: w.workOrderNumber.replace('WO-', ''),
            primary: w.plannedQty,
            secondary: w.goodQty,
            tertiary: w.rejectedQty,
          })),
          primaryLabel: 'Planned',
          secondaryLabel: 'Good',
          tertiaryLabel: 'Rejected',
          primaryColorClass: 'bg-slate-400',
          secondaryColorClass: 'bg-[#0F2744]',
          tertiaryColorClass: 'bg-red-500',
        },
        lineChart: {
          title: 'Daily Entry Trend Across Work Orders',
          subtitle: 'Good vs rejected units logged across work order entries',
          data: dailyLine,
          primaryLabel: 'Good Output',
          secondaryLabel: 'Rejected Units',
        },
        pieChart: {
          title: 'Work Order Status Distribution',
          subtitle: 'Active, ready, held, and completed orders',
          slices: [
            { label: 'In Progress', value: counts('In Progress'), color: '#2563EB' },
            { label: 'Ready for Production', value: counts('Ready for Production'), color: '#64748B' },
            { label: 'On Hold', value: counts('On Hold'), color: '#D97706' },
            { label: 'Completed', value: counts('Completed'), color: '#059669' },
            { label: 'Pending Approval', value: counts('Pending Approval'), color: '#8B5CF6' },
            { label: 'Approved', value: counts('Approved'), color: '#0EA5E9' },
          ],
          centerLabel: 'Work Orders',
          unitLabel: 'orders',
        },
      };
    }

    case 'product-wise': {
      const prodMap = new Map<
        string,
        {
          id: string;
          code: string;
          name: string;
          category: string;
          woCount: number;
          planned: number;
          good: number;
          rejected: number;
          fgAvailable: number;
        }
      >();

      data.products.forEach((p) => {
        if (!matchCompany(p.companyId, filters.companyId)) return;
        if (filters.productId !== 'all' && p.id !== filters.productId) return;
        prodMap.set(p.id, {
          id: p.id,
          code: p.code,
          name: p.name,
          category: p.category,
          woCount: 0,
          planned: 0,
          good: 0,
          rejected: 0,
          fgAvailable: 0,
        });
      });

      scoped.workOrders.forEach((w) => {
        const entry = prodMap.get(w.productId);
        if (entry) {
          entry.woCount += 1;
          entry.planned += w.plannedQty;
          entry.good += w.goodQty;
          entry.rejected += w.rejectedQty;
        }
      });

      scoped.finishedGoods.forEach((fg) => {
        const entry = prodMap.get(fg.productId);
        if (entry) {
          entry.fgAvailable += fg.availableReleasedQty;
        }
      });

      const rows = Array.from(prodMap.values())
        .filter((r) => r.woCount > 0 || r.fgAvailable > 0 || filters.productId !== 'all')
        .map((r) => {
          const total = r.good + r.rejected;
          const yieldPct = total > 0 ? Math.round((r.good / total) * 1000) / 10 : 0;
          return {
            id: r.id,
            code: r.code,
            name: r.name,
            category: r.category,
            woCount: r.woCount,
            planned: r.planned,
            good: r.good,
            rejected: r.rejected,
            yieldPct: `${yieldPct}%`,
            fgAvailable: r.fgAvailable,
          };
        });

      const palette = ['#0F2744', '#2563EB', '#059669', '#D97706', '#7C3AED'];

      return {
        columns: [
          { key: 'code', header: 'Product Code', isMono: true },
          { key: 'name', header: 'Product Name' },
          { key: 'category', header: 'Category' },
          { key: 'woCount', header: 'Work Orders', align: 'right' },
          { key: 'planned', header: 'Planned Qty', align: 'right' },
          { key: 'good', header: 'Good Qty', align: 'right' },
          { key: 'rejected', header: 'Rejected Qty', align: 'right' },
          { key: 'yieldPct', header: 'Yield %', align: 'right' },
          { key: 'fgAvailable', header: 'FG Released', align: 'right' },
        ],
        rows,
        barChart: {
          title: 'Planned vs Good Production by Product',
          subtitle: 'Volume comparison across product lines',
          data: rows.map((r) => ({
            key: r.id,
            label: r.code.replace('PRD-', ''),
            primary: r.planned,
            secondary: r.good,
          })),
          primaryLabel: 'Planned Qty',
          secondaryLabel: 'Good Qty',
          primaryColorClass: 'bg-slate-400',
          secondaryColorClass: 'bg-[#0F2744]',
        },
        lineChart: {
          title: 'Daily Good Output Trend',
          subtitle: 'Daily production trend for filtered product scope',
          data: dailyLine,
          primaryLabel: 'Good Output',
          secondaryLabel: 'Rejected Units',
        },
        pieChart: {
          title: 'Good Output Share by Product',
          subtitle: 'Contribution to total good units produced',
          slices: rows.map((r, i) => ({
            label: r.name,
            value: r.good,
            color: palette[i % palette.length],
          })),
          centerLabel: 'Good Output',
          unitLabel: 'units',
        },
      };
    }

    case 'plant-wise': {
      const relevantPlants = data.plants.filter(
        (p) =>
          matchCompany(p.companyId, filters.companyId) &&
          matchPlant(p.id, filters.plantId)
      );
      const rows = relevantPlants.map((plant) => {
        const wos = scoped.workOrders.filter((w) => w.plantId === plant.id);
        const insps = scoped.qualityInspections.filter((q) => q.plantId === plant.id);
        const planned = wos.reduce((a, w) => a + w.plannedQty, 0);
        const good = wos.reduce((a, w) => a + w.goodQty, 0);
        const rejected = wos.reduce((a, w) => a + w.rejectedQty, 0);
        const achPct = planned > 0 ? Math.round((good / planned) * 1000) / 10 : 0;
        const inspected = insps.reduce((a, q) => a + q.inspectedQty, 0);
        const passed = insps.reduce((a, q) => a + q.approvedQty, 0);
        const passPct = inspected > 0 ? Math.round((passed / inspected) * 1000) / 10 : 0;

        return {
          id: plant.id,
          code: plant.code,
          name: plant.name,
          companyName: companyNameMap.get(plant.companyId) ?? plant.companyId,
          woCount: wos.length,
          planned,
          good,
          rejected,
          achievementPct: `${achPct}%`,
          qualityPassPct: `${passPct}%`,
          status: plant.status,
        };
      });

      const palette = ['#0F2744', '#2563EB', '#059669', '#D97706'];

      return {
        columns: [
          { key: 'code', header: 'Plant Code', isMono: true },
          { key: 'name', header: 'Plant Name' },
          { key: 'companyName', header: 'Company' },
          { key: 'woCount', header: 'Work Orders', align: 'right' },
          { key: 'planned', header: 'Planned Qty', align: 'right' },
          { key: 'good', header: 'Good Qty', align: 'right' },
          { key: 'rejected', header: 'Rejected Qty', align: 'right' },
          { key: 'achievementPct', header: 'Achievement %', align: 'right' },
          { key: 'qualityPassPct', header: 'QA Pass %', align: 'right' },
          { key: 'status', header: 'Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Planned vs Good Production by Plant',
          subtitle: 'Cross-plant manufacturing output comparison',
          data: rows.map((r) => ({
            key: r.id,
            label: r.code,
            primary: r.planned,
            secondary: r.good,
            tertiary: r.rejected,
          })),
          primaryLabel: 'Planned',
          secondaryLabel: 'Good',
          tertiaryLabel: 'Rejected',
          primaryColorClass: 'bg-slate-400',
          secondaryColorClass: 'bg-[#0F2744]',
          tertiaryColorClass: 'bg-red-500',
        },
        lineChart: {
          title: 'Daily Plant Output Trend',
          subtitle: 'Combined daily good and rejected units across filtered plants',
          data: dailyLine,
          primaryLabel: 'Good Output',
          secondaryLabel: 'Rejected Units',
        },
        pieChart: {
          title: 'Good Production Share by Plant',
          subtitle: 'Distribution of good output across plants',
          slices: rows.map((r, i) => ({
            label: r.name,
            value: r.good,
            color: palette[i % palette.length],
          })),
          centerLabel: 'Good Output',
          unitLabel: 'units',
        },
      };
    }

    case 'shift-wise': {
      const rows = scoped.shifts.map((s) => {
        const entries = scoped.productionEntries.filter((e) => e.shiftId === s.id);
        const loggedGood =
          entries.length > 0
            ? entries.reduce((a, e) => a + e.goodQty, 0)
            : s.actualGoodUnits;
        const loggedRej =
          entries.length > 0
            ? entries.reduce((a, e) => a + e.rejectedQty, 0)
            : s.actualRejectedUnits;
        const achPct =
          s.targetUnits > 0 ? Math.round((loggedGood / s.targetUnits) * 1000) / 10 : 0;

        return {
          id: s.id,
          code: s.code,
          name: s.name,
          plantName: plantNameMap.get(s.plantId) ?? s.plantId,
          supervisorName: s.supervisorName,
          operatorCount: s.assignedOperatorCount,
          targetUnits: s.targetUnits,
          goodUnits: loggedGood,
          rejectedUnits: loggedRej,
          achievementPct: `${achPct}%`,
          status: s.status,
        };
      });

      const palette = ['#0F2744', '#2563EB', '#059669', '#D97706', '#7C3AED'];

      return {
        columns: [
          { key: 'code', header: 'Shift Code', isMono: true },
          { key: 'name', header: 'Shift Name' },
          { key: 'plantName', header: 'Plant' },
          { key: 'supervisorName', header: 'Supervisor' },
          { key: 'operatorCount', header: 'Operators', align: 'right' },
          { key: 'targetUnits', header: 'Target Units', align: 'right' },
          { key: 'goodUnits', header: 'Actual Good', align: 'right' },
          { key: 'rejectedUnits', header: 'Rejected', align: 'right' },
          { key: 'achievementPct', header: 'Achievement %', align: 'right' },
          { key: 'status', header: 'Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Shift Target vs Actual Good Units',
          subtitle: 'Shift performance comparison across active schedules',
          data: rows.map((r) => ({
            key: r.id,
            label: `${plantCodeMap.get(scoped.shifts.find((s) => s.id === r.id)?.plantId ?? '') ?? ''} ${r.code}`,
            primary: r.targetUnits,
            secondary: r.goodUnits,
            tertiary: r.rejectedUnits,
          })),
          primaryLabel: 'Shift Target',
          secondaryLabel: 'Actual Good',
          tertiaryLabel: 'Rejected',
          primaryColorClass: 'bg-slate-400',
          secondaryColorClass: 'bg-[#0F2744]',
          tertiaryColorClass: 'bg-red-500',
        },
        lineChart: {
          title: 'Daily Shift Output Trend',
          subtitle: 'Daily good vs rejected units recorded across shifts',
          data: dailyLine,
          primaryLabel: 'Good Output',
          secondaryLabel: 'Rejected Units',
        },
        pieChart: {
          title: 'Good Output Distribution by Shift',
          subtitle: 'Share of production contributed by each shift',
          slices: rows.map((r, i) => ({
            label: `${r.name} (${r.code})`,
            value: r.goodUnits,
            color: palette[i % palette.length],
          })),
          centerLabel: 'Shift Good',
          unitLabel: 'units',
        },
      };
    }

    case 'operator-wise': {
      const operators = data.users.filter(
        (u) =>
          u.role === UserRole.OPERATOR &&
          matchCompany(u.companyId, filters.companyId) &&
          matchPlant(u.plantId, filters.plantId)
      );

      const rows = operators
        .map((op) => {
          const opEntries = scoped.productionEntries.filter(
            (e) => e.operatorId === op.id
          );
          const good = opEntries.reduce((a, e) => a + e.goodQty, 0);
          const rejected = opEntries.reduce((a, e) => a + e.rejectedQty, 0);
          const total = good + rejected;
          const yieldPct = total > 0 ? Math.round((good / total) * 1000) / 10 : 0;
          const shiftName =
            data.shifts.find((s) => s.id === op.assignedShiftId)?.name ?? 'Unassigned';
          return {
            id: op.id,
            employeeCode: op.employeeCode,
            name: op.name,
            plantName: plantNameMap.get(op.plantId) ?? op.plantId,
            shiftName,
            entriesCount: opEntries.length,
            totalQty: total,
            goodQty: good,
            rejectedQty: rejected,
            yieldPct: `${yieldPct}%`,
            status: op.status,
          };
        })
        .filter((r) => r.entriesCount > 0 || (filters.workOrderId === 'all' && filters.productId === 'all'));

      const reviewedCount = scoped.productionEntries.filter(
        (e) => e.reviewStatus === 'Reviewed'
      ).length;
      const pendingReviewCount = scoped.productionEntries.filter(
        (e) => e.reviewStatus === 'Pending Review'
      ).length;
      const flaggedCount = scoped.productionEntries.filter(
        (e) => e.reviewStatus === 'Flagged'
      ).length;

      return {
        columns: [
          { key: 'employeeCode', header: 'Emp. Code', isMono: true },
          { key: 'name', header: 'Operator Name' },
          { key: 'plantName', header: 'Plant' },
          { key: 'shiftName', header: 'Assigned Shift' },
          { key: 'entriesCount', header: 'Entries', align: 'right' },
          { key: 'totalQty', header: 'Total Produced', align: 'right' },
          { key: 'goodQty', header: 'Good Qty', align: 'right' },
          { key: 'rejectedQty', header: 'Rejected Qty', align: 'right' },
          { key: 'yieldPct', header: 'Good Yield %', align: 'right' },
          { key: 'status', header: 'Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Good vs Rejected Output by Operator',
          subtitle: 'Individual operator output across logged production entries',
          data: rows.map((r) => ({
            key: r.id,
            label: r.name.split(' ')[0],
            primary: r.goodQty,
            secondary: r.rejectedQty,
          })),
          primaryLabel: 'Good Qty',
          secondaryLabel: 'Rejected Qty',
          primaryColorClass: 'bg-[#0F2744]',
          secondaryColorClass: 'bg-red-500',
        },
        lineChart: {
          title: 'Daily Operator Output Trend',
          subtitle: 'Daily production entry totals across filtered operators',
          data: dailyLine,
          primaryLabel: 'Good Output',
          secondaryLabel: 'Rejected Units',
        },
        pieChart: {
          title: 'Production Entry Review Status',
          subtitle: 'Supervisor verification status of operator logs',
          slices: [
            { label: 'Reviewed', value: reviewedCount, color: '#059669' },
            { label: 'Pending Review', value: pendingReviewCount, color: '#D97706' },
            { label: 'Flagged', value: flaggedCount, color: '#DC2626' },
          ],
          centerLabel: 'Entries',
          unitLabel: 'logs',
        },
      };
    }

    case 'raw-material-stock': {
      const rows = scoped.rawMaterials.map((m) => {
        const stockStatus =
          m.availableQty === 0
            ? 'Out of Stock'
            : m.availableQty < m.reorderLevel
            ? 'Low Stock'
            : 'Sufficient';
        const stockValue = Math.round(m.availableQty * m.unitCostInr);
        return {
          id: m.id,
          code: m.code,
          name: m.name,
          category: m.category,
          plantName: plantNameMap.get(m.plantId) ?? m.plantId,
          availableQty: m.availableQty,
          reservedQty: m.reservedQty,
          qualityHoldQty: m.qualityHoldQty,
          reorderLevel: m.reorderLevel,
          unit: m.baseUnit,
          stockValue,
          stockStatus,
        };
      });

      const sufficientCount = rows.filter((r) => r.stockStatus === 'Sufficient').length;
      const lowCount = rows.filter((r) => r.stockStatus === 'Low Stock').length;
      const outCount = rows.filter((r) => r.stockStatus === 'Out of Stock').length;

      return {
        columns: [
          { key: 'code', header: 'Material Code', isMono: true },
          { key: 'name', header: 'Material Name' },
          { key: 'category', header: 'Category' },
          { key: 'plantName', header: 'Plant' },
          { key: 'availableQty', header: 'Available', align: 'right' },
          { key: 'reservedQty', header: 'Reserved', align: 'right' },
          { key: 'qualityHoldQty', header: 'QA Hold', align: 'right' },
          { key: 'reorderLevel', header: 'Min Stock', align: 'right' },
          { key: 'unit', header: 'Unit' },
          { key: 'stockValue', header: 'Value (INR)', align: 'right' },
          { key: 'stockStatus', header: 'Stock Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Available vs Reserved Stock by Material',
          subtitle: 'Top raw material SKU balances compared against reorder levels',
          data: rows.slice(0, 7).map((r) => ({
            key: r.id,
            label: r.code.replace('RM-', ''),
            primary: r.availableQty,
            secondary: r.reservedQty,
            tertiary: r.reorderLevel,
          })),
          primaryLabel: 'Available',
          secondaryLabel: 'Reserved',
          tertiaryLabel: 'Min Stock',
          primaryColorClass: 'bg-[#0F2744]',
          secondaryColorClass: 'bg-blue-600',
          tertiaryColorClass: 'bg-amber-500',
        },
        lineChart: {
          title: 'Daily Stock Movement Activity',
          subtitle: 'Daily inventory movement quantities across receipts and issues',
          data: buildMovementLineData(scoped.stockMovements),
          primaryLabel: 'Receipts',
          secondaryLabel: 'Issues',
          strokeColor: '#059669',
          secondaryStrokeColor: '#0F2744',
        },
        pieChart: {
          title: 'Inventory Stock Health',
          subtitle: 'SKUs classified against minimum reorder levels',
          slices: [
            { label: 'Sufficient', value: sufficientCount, color: '#059669' },
            { label: 'Low Stock', value: lowCount, color: '#D97706' },
            { label: 'Out of Stock', value: outCount, color: '#DC2626' },
          ],
          centerLabel: 'Materials',
          unitLabel: 'SKUs',
        },
      };
    }

    case 'low-stock': {
      const lowItems = scoped.rawMaterials.filter(
        (m) => m.availableQty < m.reorderLevel
      );
      const rows = lowItems.map((m) => {
        const shortfall = Math.max(0, m.reorderLevel - m.availableQty);
        const estCost = Math.round(shortfall * m.unitCostInr);
        const stockStatus = m.availableQty === 0 ? 'Out of Stock' : 'Low Stock';
        return {
          id: m.id,
          code: m.code,
          name: m.name,
          category: m.category,
          plantName: plantNameMap.get(m.plantId) ?? m.plantId,
          availableQty: m.availableQty,
          reorderLevel: m.reorderLevel,
          shortfallQty: shortfall,
          unit: m.baseUnit,
          supplierName: supplierNameMap.get(m.primarySupplierId) ?? 'Unassigned',
          estReplenishmentCost: estCost,
          stockStatus,
        };
      });

      const outCount = rows.filter((r) => r.stockStatus === 'Out of Stock').length;
      const lowCount = rows.filter((r) => r.stockStatus === 'Low Stock').length;
      const healthyCount = scoped.rawMaterials.length - rows.length;

      return {
        columns: [
          { key: 'code', header: 'Material Code', isMono: true },
          { key: 'name', header: 'Material Name' },
          { key: 'plantName', header: 'Plant' },
          { key: 'availableQty', header: 'Available', align: 'right' },
          { key: 'reorderLevel', header: 'Min Stock', align: 'right' },
          { key: 'shortfallQty', header: 'Shortfall', align: 'right' },
          { key: 'unit', header: 'Unit' },
          { key: 'supplierName', header: 'Preferred Supplier' },
          { key: 'estReplenishmentCost', header: 'Est. Cost (INR)', align: 'right' },
          { key: 'stockStatus', header: 'Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Available vs Minimum Stock Level (Shortfall Items)',
          subtitle: 'Materials currently below safety reorder threshold',
          data: rows.map((r) => ({
            key: r.id,
            label: r.code.replace('RM-', ''),
            primary: r.availableQty,
            secondary: r.reorderLevel,
          })),
          primaryLabel: 'Available Qty',
          secondaryLabel: 'Min Stock Level',
          primaryColorClass: 'bg-red-500',
          secondaryColorClass: 'bg-[#0F2744]',
        },
        lineChart: {
          title: 'Recent Material Issue vs Receipt Trend',
          subtitle: 'Movement volume impacting safety stock levels',
          data: buildMovementLineData(scoped.stockMovements),
          primaryLabel: 'Receipts',
          secondaryLabel: 'Issues',
          strokeColor: '#059669',
          secondaryStrokeColor: '#D97706',
        },
        pieChart: {
          title: 'Low-Stock Severity vs Healthy SKUs',
          subtitle: 'Proportion of catalog requiring immediate replenishment',
          slices: [
            { label: 'Low Stock', value: lowCount, color: '#D97706' },
            { label: 'Out of Stock', value: outCount, color: '#DC2626' },
            { label: 'Healthy Stock', value: Math.max(0, healthyCount), color: '#059669' },
          ],
          centerLabel: 'Low Stock',
          unitLabel: 'SKUs',
        },
      };
    }

    case 'material-consumption': {
      const rows = scoped.stockMovements.map((sm) => ({
        id: sm.id,
        movementNumber: sm.movementNumber,
        movementDate: sm.movementDate,
        movementType: sm.movementType,
        rawMaterialCode: sm.rawMaterialCode,
        rawMaterialName: sm.rawMaterialName,
        plantName: plantNameMap.get(sm.plantId) ?? sm.plantId,
        quantity: sm.quantity,
        unit: sm.unit,
        referenceNumber: sm.referenceNumber,
        performedBy: sm.performedBy,
      }));

      const sumByType = (t: string) =>
        scoped.stockMovements
          .filter((sm) => sm.movementType === t)
          .reduce((a, sm) => a + sm.quantity, 0);

      const typeGroups = [
        { label: 'Issue', qty: sumByType('Issue') },
        { label: 'Receipt', qty: sumByType('Receipt') },
        { label: 'Reservation', qty: sumByType('Reservation') },
        { label: 'Return', qty: sumByType('Return') },
        { label: 'Adjustment', qty: sumByType('Adjustment') },
      ];

      return {
        columns: [
          { key: 'movementNumber', header: 'Movement ID', isMono: true },
          { key: 'movementDate', header: 'Date' },
          { key: 'movementType', header: 'Type', isBadge: true },
          { key: 'rawMaterialCode', header: 'Material Code', isMono: true },
          { key: 'rawMaterialName', header: 'Material Name' },
          { key: 'plantName', header: 'Plant' },
          { key: 'quantity', header: 'Quantity', align: 'right' },
          { key: 'unit', header: 'Unit' },
          { key: 'referenceNumber', header: 'Reference', isMono: true },
          { key: 'performedBy', header: 'Performed By' },
        ],
        rows,
        barChart: {
          title: 'Material Movement Volume by Transaction Type',
          subtitle: 'Total units moved across issues, receipts, reservations, and returns',
          data: typeGroups.map((g) => ({
            key: g.label,
            label: g.label,
            primary: g.qty,
          })),
          primaryLabel: 'Total Quantity Moved',
          primaryColorClass: 'bg-[#0F2744]',
        },
        lineChart: {
          title: 'Daily Receipts vs Issues Trend',
          subtitle: 'Inward receipts compared against production floor consumption issues',
          data: buildMovementLineData(scoped.stockMovements),
          primaryLabel: 'Receipts',
          secondaryLabel: 'Issues',
          strokeColor: '#059669',
          secondaryStrokeColor: '#0F2744',
        },
        pieChart: {
          title: 'Consumption & Movement Mix',
          subtitle: 'Quantity breakdown by stock movement category',
          slices: [
            { label: 'Issued to Production', value: sumByType('Issue'), color: '#0F2744' },
            { label: 'Receipts (GRN)', value: sumByType('Receipt'), color: '#059669' },
            { label: 'Reserved for WOs', value: sumByType('Reservation'), color: '#2563EB' },
            { label: 'Returned Unused', value: sumByType('Return'), color: '#D97706' },
            { label: 'Adjustments', value: sumByType('Adjustment'), color: '#64748B' },
          ],
          centerLabel: 'Moved Qty',
          unitLabel: 'units',
        },
      };
    }

    case 'supplier': {
      const rows = scoped.suppliers.map((s) => {
        const linkedMaterials = scoped.rawMaterials.filter(
          (m) => m.primarySupplierId === s.id
        );
        const linkedPrs = data.purchaseRequests.filter(
          (pr) =>
            matchCompany(pr.companyId, filters.companyId) &&
            matchPlant(pr.plantId, filters.plantId) &&
            pr.supplierName === s.name
        );
        return {
          id: s.id,
          code: s.code,
          name: s.name,
          city: s.city,
          categories: s.materialCategories.join(', '),
          linkedMaterialsCount: linkedMaterials.length,
          openPrCount: linkedPrs.filter((p) => p.status !== 'Received').length,
          onTimeDeliveryPct: `${s.onTimeDeliveryPct}%`,
          acceptedMaterialPct: `${s.acceptedMaterialPct}%`,
          rawOtd: s.onTimeDeliveryPct,
          rawAcc: s.acceptedMaterialPct,
          status: s.status,
        };
      });

      const activeCount = rows.filter((r) => r.status === 'Active').length;
      const holdCount = rows.filter((r) => r.status === 'On Hold').length;
      const inactiveCount = rows.filter((r) => r.status === 'Inactive').length;

      return {
        columns: [
          { key: 'code', header: 'Supplier Code', isMono: true },
          { key: 'name', header: 'Supplier Name' },
          { key: 'city', header: 'City' },
          { key: 'categories', header: 'Supplied Categories' },
          { key: 'linkedMaterialsCount', header: 'Linked SKUs', align: 'right' },
          { key: 'openPrCount', header: 'Active PRs', align: 'right' },
          { key: 'onTimeDeliveryPct', header: 'On-Time Delivery', align: 'right' },
          { key: 'acceptedMaterialPct', header: 'QA Acceptance', align: 'right' },
          { key: 'status', header: 'Status', isBadge: true },
        ],
        rows: rows.map(({ rawOtd: _a, rawAcc: _b, ...rest }) => rest),
        barChart: {
          title: 'Supplier Delivery & Quality Performance (%)',
          subtitle: 'On-time delivery vs accepted material rate by vendor',
          data: rows.map((r) => ({
            key: r.id,
            label: r.code.replace('SUP-', ''),
            primary: r.rawOtd,
            secondary: r.rawAcc,
          })),
          primaryLabel: 'On-Time Delivery %',
          secondaryLabel: 'QA Acceptance %',
          primaryColorClass: 'bg-[#0F2744]',
          secondaryColorClass: 'bg-emerald-600',
          unitSuffix: '%',
        },
        lineChart: {
          title: 'Supplier Performance Comparison Curve',
          subtitle: 'Acceptance rate benchmark across approved supplier base',
          data: rows.map((r) => ({
            key: r.id,
            label: r.code.replace('SUP-', ''),
            value: r.rawAcc,
            secondaryValue: r.rawOtd,
          })),
          primaryLabel: 'QA Acceptance %',
          secondaryLabel: 'On-Time Delivery %',
          strokeColor: '#059669',
          secondaryStrokeColor: '#2563EB',
          unitSuffix: '%',
        },
        pieChart: {
          title: 'Supplier Approval Status',
          subtitle: 'Active, on-hold, and inactive vendors',
          slices: [
            { label: 'Active', value: activeCount, color: '#059669' },
            { label: 'On Hold', value: holdCount, color: '#D97706' },
            { label: 'Inactive', value: inactiveCount, color: '#94A3B8' },
          ],
          centerLabel: 'Suppliers',
          unitLabel: 'vendors',
        },
      };
    }

    case 'quality-inspection': {
      const rows = scoped.qualityInspections.map((q) => {
        const passPct =
          q.inspectedQty > 0
            ? Math.round((q.approvedQty / q.inspectedQty) * 1000) / 10
            : 0;
        return {
          id: q.id,
          inspectionNumber: q.inspectionNumber,
          inspectionDate: q.inspectionDate,
          type: q.type,
          workOrderNumber: q.workOrderNumber ?? q.referenceCode,
          productName: q.productName,
          inspectorName: q.inspectorName,
          inspectedQty: q.inspectedQty,
          approvedQty: q.approvedQty,
          reworkQty: q.reworkQty,
          rejectedQty: q.rejectedQty,
          passPct: `${passPct}%`,
          disposition: q.disposition,
        };
      });

      const byDate = new Map<
        string,
        { passed: number; rework: number; rejected: number; inspected: number }
      >();
      scoped.qualityInspections.forEach((q) => {
        const curr = byDate.get(q.inspectionDate) ?? {
          passed: 0,
          rework: 0,
          rejected: 0,
          inspected: 0,
        };
        curr.passed += q.approvedQty;
        curr.rework += q.reworkQty;
        curr.rejected += q.rejectedQty;
        curr.inspected += q.inspectedQty;
        byDate.set(q.inspectionDate, curr);
      });

      const countDisp = (d: string) =>
        rows.filter((r) => r.disposition === d).length;

      return {
        columns: [
          { key: 'inspectionNumber', header: 'Inspection ID', isMono: true },
          { key: 'inspectionDate', header: 'Date' },
          { key: 'type', header: 'Stage' },
          { key: 'workOrderNumber', header: 'Work Order', isMono: true },
          { key: 'productName', header: 'Product' },
          { key: 'inspectorName', header: 'Inspector' },
          { key: 'inspectedQty', header: 'Inspected', align: 'right' },
          { key: 'approvedQty', header: 'Passed', align: 'right' },
          { key: 'reworkQty', header: 'Rework', align: 'right' },
          { key: 'rejectedQty', header: 'Rejected', align: 'right' },
          { key: 'passPct', header: 'Pass %', align: 'right' },
          { key: 'disposition', header: 'Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Inspected vs Passed & Rework/Rejected Units',
          subtitle: 'Outcome volumes by quality inspection record',
          data: rows.map((r) => ({
            key: r.id,
            label: r.inspectionNumber.replace('INSP-26-', '#'),
            primary: r.approvedQty,
            secondary: r.reworkQty,
            tertiary: r.rejectedQty,
          })),
          primaryLabel: 'Passed',
          secondaryLabel: 'Rework',
          tertiaryLabel: 'Rejected',
          primaryColorClass: 'bg-emerald-600',
          secondaryColorClass: 'bg-amber-500',
          tertiaryColorClass: 'bg-red-600',
        },
        lineChart: {
          title: 'Daily Quality Pass Rate Trend (%)',
          subtitle: 'Percentage of inspected units cleared without defects',
          data: Array.from(byDate.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([date, v]) => ({
              key: date,
              label: date.slice(5),
              value: v.inspected > 0 ? Math.round((v.passed / v.inspected) * 1000) / 10 : 0,
            })),
          primaryLabel: 'Pass Rate %',
          strokeColor: '#059669',
          unitSuffix: '%',
        },
        pieChart: {
          title: 'Inspection Status Distribution',
          subtitle: 'Breakdown across all 6 QA statuses',
          slices: [
            { label: 'Passed', value: countDisp('Passed'), color: '#059669' },
            { label: 'Partially Passed', value: countDisp('Partially Passed'), color: '#2563EB' },
            { label: 'Rework Required', value: countDisp('Rework Required'), color: '#D97706' },
            { label: 'Pending', value: countDisp('Pending'), color: '#94A3B8' },
            { label: 'In Progress', value: countDisp('In Progress'), color: '#0EA5E9' },
            { label: 'Rejected', value: countDisp('Rejected'), color: '#DC2626' },
          ],
          centerLabel: 'Inspections',
          unitLabel: 'lots',
        },
      };
    }

    case 'rejection-rework': {
      const defectInspections = scoped.qualityInspections.filter(
        (q) => q.rejectedQty > 0 || q.reworkQty > 0 || q.disposition === 'Rework Required' || q.disposition === 'Rejected'
      );
      const rows = defectInspections.map((q) => {
        const lossPct =
          q.inspectedQty > 0
            ? Math.round(((q.rejectedQty + q.reworkQty) / q.inspectedQty) * 1000) / 10
            : 0;
        return {
          id: q.id,
          inspectionNumber: q.inspectionNumber,
          inspectionDate: q.inspectionDate,
          workOrderNumber: q.workOrderNumber ?? q.referenceCode,
          productName: q.productName,
          plantName: plantNameMap.get(q.plantId) ?? q.plantId,
          defectCategory: q.defectCategory,
          defectDescription: q.defectDescription ?? q.remarks,
          reworkQty: q.reworkQty,
          rejectedQty: q.rejectedQty,
          lossPct: `${lossPct}%`,
          disposition: q.disposition,
        };
      });

      const byCategory = new Map<string, { rework: number; rejected: number }>();
      defectInspections.forEach((q) => {
        const cat = q.defectCategory || 'Unspecified';
        const curr = byCategory.get(cat) ?? { rework: 0, rejected: 0 };
        curr.rework += q.reworkQty;
        curr.rejected += q.rejectedQty;
        byCategory.set(cat, curr);
      });

      const byDate = new Map<string, { rework: number; rejected: number }>();
      scoped.qualityInspections.forEach((q) => {
        const curr = byDate.get(q.inspectionDate) ?? { rework: 0, rejected: 0 };
        curr.rework += q.reworkQty;
        curr.rejected += q.rejectedQty;
        byDate.set(q.inspectionDate, curr);
      });

      const totalRework = defectInspections.reduce((a, q) => a + q.reworkQty, 0);
      const totalRej = defectInspections.reduce((a, q) => a + q.rejectedQty, 0);

      return {
        columns: [
          { key: 'inspectionNumber', header: 'Inspection ID', isMono: true },
          { key: 'inspectionDate', header: 'Date' },
          { key: 'workOrderNumber', header: 'Work Order', isMono: true },
          { key: 'productName', header: 'Product' },
          { key: 'plantName', header: 'Plant' },
          { key: 'defectCategory', header: 'Defect Category' },
          { key: 'defectDescription', header: 'Defect Description' },
          { key: 'reworkQty', header: 'Rework Qty', align: 'right' },
          { key: 'rejectedQty', header: 'Rejected Qty', align: 'right' },
          { key: 'lossPct', header: 'Defect %', align: 'right' },
          { key: 'disposition', header: 'Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Rework vs Rejected Units by Defect Category',
          subtitle: 'Root-cause categories driving rework and scrap',
          data: Array.from(byCategory.entries()).map(([cat, v]) => ({
            key: cat,
            label: cat.split(' ')[0],
            primary: v.rework,
            secondary: v.rejected,
          })),
          primaryLabel: 'Rework Qty',
          secondaryLabel: 'Rejected Qty',
          primaryColorClass: 'bg-amber-500',
          secondaryColorClass: 'bg-red-600',
        },
        lineChart: {
          title: 'Daily Rework & Rejection Trend',
          subtitle: 'Units flagged for rework vs permanent rejection over time',
          data: Array.from(byDate.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([date, v]) => ({
              key: date,
              label: date.slice(5),
              value: v.rework,
              secondaryValue: v.rejected,
            })),
          primaryLabel: 'Rework Qty',
          secondaryLabel: 'Rejected Qty',
          strokeColor: '#D97706',
          secondaryStrokeColor: '#DC2626',
        },
        pieChart: {
          title: 'Rework vs Scrap Rejection Split',
          subtitle: 'Recoverable rework units vs scrapped rejections',
          slices: [
            { label: 'Rework Units', value: totalRework, color: '#D97706' },
            { label: 'Rejected (Scrap)', value: totalRej, color: '#DC2626' },
          ],
          centerLabel: 'Non-Passing',
          unitLabel: 'units',
        },
      };
    }

    case 'finished-goods': {
      const rows = scoped.finishedGoods.map((fg) => ({
        id: fg.id,
        productCode: fg.productCode,
        productName: fg.productName,
        batchNumber: fg.batchNumber,
        sourceWorkOrderNumber: fg.sourceWorkOrderNumber,
        plantName: plantNameMap.get(fg.plantId) ?? fg.plantId,
        productionDate: fg.productionDate,
        warehouseBin: fg.warehouseBin,
        producedQty: fg.producedQty,
        qualityApprovedQty: fg.qualityApprovedQty,
        heldQty: fg.heldQty,
        rejectedQty: fg.rejectedQty,
        availableReleasedQty: fg.availableReleasedQty,
        releaseStatus: fg.releaseStatus,
      }));

      const releasedQty = rows.reduce((a, r) => a + r.availableReleasedQty, 0);
      const heldQty = rows.reduce((a, r) => a + r.heldQty, 0);
      const rejectedQty = rows.reduce((a, r) => a + r.rejectedQty, 0);

      return {
        columns: [
          { key: 'productCode', header: 'Product Code', isMono: true },
          { key: 'productName', header: 'Product Name' },
          { key: 'batchNumber', header: 'Batch No.', isMono: true },
          { key: 'sourceWorkOrderNumber', header: 'Source WO', isMono: true },
          { key: 'plantName', header: 'Plant' },
          { key: 'warehouseBin', header: 'Bin', isMono: true },
          { key: 'producedQty', header: 'Produced', align: 'right' },
          { key: 'qualityApprovedQty', header: 'QA Approved', align: 'right' },
          { key: 'heldQty', header: 'Held/Rework', align: 'right' },
          { key: 'rejectedQty', header: 'Rejected', align: 'right' },
          { key: 'availableReleasedQty', header: 'Available FG', align: 'right' },
          { key: 'releaseStatus', header: 'Release Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Produced vs Available Released FG by Batch',
          subtitle: 'Only QA-approved units enter available dispatch inventory',
          data: rows.map((r) => ({
            key: r.id,
            label: r.batchNumber.replace('BTH-', ''),
            primary: r.producedQty,
            secondary: r.availableReleasedQty,
            tertiary: r.heldQty + r.rejectedQty,
          })),
          primaryLabel: 'Total Produced',
          secondaryLabel: 'Released FG',
          tertiaryLabel: 'Excluded (Hold/Rej)',
          primaryColorClass: 'bg-slate-400',
          secondaryColorClass: 'bg-emerald-600',
          tertiaryColorClass: 'bg-amber-500',
        },
        lineChart: {
          title: 'Finished Goods Batch Release Trend',
          subtitle: 'Available released quantity across production dates',
          data: [...rows]
            .sort((a, b) => a.productionDate.localeCompare(b.productionDate))
            .map((r) => ({
              key: r.id,
              label: r.productionDate.slice(5),
              value: r.availableReleasedQty,
              secondaryValue: r.producedQty,
            })),
          primaryLabel: 'Released FG',
          secondaryLabel: 'Produced Qty',
          strokeColor: '#059669',
          secondaryStrokeColor: '#0F2744',
        },
        pieChart: {
          title: 'Finished Goods Disposition Breakdown',
          subtitle: 'Released inventory vs held and rejected units',
          slices: [
            { label: 'Available Released', value: releasedQty, color: '#059669' },
            { label: 'Held / Rework', value: heldQty, color: '#D97706' },
            { label: 'Rejected', value: rejectedQty, color: '#DC2626' },
          ],
          centerLabel: 'FG Units',
          unitLabel: 'units',
        },
      };
    }

    case 'request-approval': {
      const rows = scoped.requests.map((r) => ({
        id: r.id,
        requestNumber: r.requestNumber,
        type: r.type,
        title: r.title,
        requesterName: r.requesterName,
        plantName: plantNameMap.get(r.plantId) ?? r.plantId,
        relatedWorkOrderNumber: r.relatedWorkOrderNumber ?? '—',
        requestedQty:
          r.requestedQty !== undefined
            ? `${r.requestedQty} ${r.unit ?? 'Nos'}`
            : '—',
        submittedDate: r.submittedDate,
        ageingHours: `${r.ageingHours}h`,
        priority: r.priority,
        approverName: r.approverName ?? 'Pending',
        status: r.status,
      }));

      const countType = (t: string) => rows.filter((r) => r.type === t).length;
      const countStatus = (s: string) => rows.filter((r) => r.status === s).length;

      const byDate = new Map<string, { opened: number; approvedOrDone: number }>();
      scoped.requests.forEach((r) => {
        const curr = byDate.get(r.submittedDate) ?? { opened: 0, approvedOrDone: 0 };
        curr.opened += 1;
        if (
          r.status === 'Approved' ||
          r.status === 'Partially Approved' ||
          r.status === 'In Progress' ||
          r.status === 'Completed'
        ) {
          curr.approvedOrDone += 1;
        }
        byDate.set(r.submittedDate, curr);
      });

      return {
        columns: [
          { key: 'requestNumber', header: 'Request ID', isMono: true },
          { key: 'type', header: 'Type' },
          { key: 'title', header: 'Title' },
          { key: 'requesterName', header: 'Requested By' },
          { key: 'plantName', header: 'Plant' },
          { key: 'requestedQty', header: 'Req. Qty', align: 'right' },
          { key: 'submittedDate', header: 'Date' },
          { key: 'ageingHours', header: 'Ageing', align: 'right' },
          { key: 'priority', header: 'Priority', isBadge: true },
          { key: 'approverName', header: 'Assigned Approver' },
          { key: 'status', header: 'Status', isBadge: true },
        ],
        rows,
        barChart: {
          title: 'Requests Volume by Category',
          subtitle: 'Count of Material, Purchase, Production, and Quality requests',
          data: [
            { key: 'Material Request', label: 'Material', primary: countType('Material Request') },
            { key: 'Purchase Request', label: 'Purchase', primary: countType('Purchase Request') },
            { key: 'Production Request', label: 'Production', primary: countType('Production Request') },
            { key: 'Quality Request', label: 'Quality', primary: countType('Quality Request') },
          ],
          primaryLabel: 'Requests',
          primaryColorClass: 'bg-[#0F2744]',
        },
        lineChart: {
          title: 'Daily Request Submission vs Approval Trend',
          subtitle: 'Requests raised vs requests approved or completed by date',
          data: Array.from(byDate.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([date, v]) => ({
              key: date,
              label: date.slice(5),
              value: v.opened,
              secondaryValue: v.approvedOrDone,
            })),
          primaryLabel: 'Total Raised',
          secondaryLabel: 'Approved / Closed',
          strokeColor: '#0F2744',
          secondaryStrokeColor: '#059669',
        },
        pieChart: {
          title: 'Request Workflow Status Distribution',
          subtitle: 'Open queue vs approved, completed, and rejected requests',
          slices: [
            { label: 'Pending Approval', value: countStatus('Pending Approval'), color: '#D97706' },
            { label: 'Submitted', value: countStatus('Submitted'), color: '#2563EB' },
            { label: 'Approved', value: countStatus('Approved'), color: '#10B981' },
            { label: 'Partially Approved', value: countStatus('Partially Approved'), color: '#6366F1' },
            { label: 'In Progress', value: countStatus('In Progress'), color: '#0EA5E9' },
            { label: 'Completed', value: countStatus('Completed'), color: '#059669' },
            { label: 'Draft', value: countStatus('Draft'), color: '#94A3B8' },
            { label: 'Rejected', value: countStatus('Rejected'), color: '#DC2626' },
            { label: 'Cancelled', value: countStatus('Cancelled'), color: '#64748B' },
          ],
          centerLabel: 'Requests',
          unitLabel: 'total',
        },
      };
    }
  }
}

function buildMovementLineData(
  movements: DemoDataset['stockMovements']
): LineDatum[] {
  const byDate = new Map<string, { receipts: number; issues: number }>();
  movements.forEach((m) => {
    const curr = byDate.get(m.movementDate) ?? { receipts: 0, issues: 0 };
    if (m.movementType === 'Receipt') curr.receipts += m.quantity;
    if (m.movementType === 'Issue') curr.issues += m.quantity;
    byDate.set(m.movementDate, curr);
  });
  return Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, v]) => ({
      key: date,
      label: date.slice(5),
      value: v.receipts,
      secondaryValue: v.issues,
    }));
}

export function exportReportToCSV(
  reportDef: ReportDefinition,
  payload: BuiltReportPayload
): string {
  const escapeCell = (val: string | number | undefined): string => {
    const str = val === undefined || val === null ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = payload.columns.map((c) => escapeCell(c.header));
  const dataLines = payload.rows.map((row) =>
    payload.columns.map((col) => escapeCell(row[col.key])).join(',')
  );

  const csvContent = [headers.join(','), ...dataLines].join('\n');
  const filename = `production360_${reportDef.id}_${getLocalIsoDate()}.csv`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return filename;
}
