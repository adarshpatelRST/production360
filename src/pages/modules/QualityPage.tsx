import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  getNextInspectionNumber,
  sortProductionEntriesNewestFirst,
  sortQualityInspectionsNewestFirst,
  useAppState,
} from '../../context/AppStateContext';
import {
  InspectionDisposition,
  InspectionType,
  ProductionEntry,
  QualityChecklistItem,
  QualityInspection,
  UserRole,
} from '../../types';
import {
  formatCreatedTime12h,
  formatDateShort,
  formatNumber,
  formatPercent,
  getLocalIsoDate,
} from '../../utils/formatters';
import {
  DATE_RANGE_OPTIONS,
  DateRangeKey,
  isDateInRange,
} from '../../components/dashboard/dashboardUtils';
import { QualityTrendChart, QualityTrendPoint } from '../../components/charts/QualityTrendChart';
import { StatusDistributionChart } from '../../components/charts/StatusDistributionChart';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

const ALL_INSPECTION_STATUSES: InspectionDisposition[] = [
  'Pending',
  'In Progress',
  'Passed',
  'Partially Passed',
  'Rejected',
  'Rework Required',
];

const DEFAULT_CHECKLIST = (): QualityChecklistItem[] => [
  { id: 'chk-1', criterion: 'Dimensional & Visual Specification Check', result: 'Pass' },
  { id: 'chk-2', criterion: 'Functional / Performance Verification', result: 'Pass' },
  { id: 'chk-3', criterion: 'Surface Finish, Marking & Packaging', result: 'Pass' },
];

export const QualityPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    recordQualityInspection,
    deleteQualityInspection,
  } = useAppState();

  // Business Rule: Only authorized Quality users can approve/record inspections
  const isAuthorizedQualityUser = currentUser?.role === UserRole.QUALITY_MANAGER;

  const [activeTab, setActiveTab] = useState<'pending' | 'history' | 'trends'>('pending');
  const [trendDateRange, setTrendDateRange] = useState<DateRangeKey>('30d');
  const [viewingItem, setViewingItem] = useState<QualityInspection | null>(null);
  const [deletingItem, setDeletingItem] = useState<QualityInspection | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<QualityInspection | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [newCriterionText, setNewCriterionText] = useState('');

  const scopedInspections = useMemo(
    () =>
      sortQualityInspectionsNewestFirst(
        data.qualityInspections.filter(
          (i) =>
            i.companyId === selectedCompanyId &&
            (selectedPlantId === 'all' || i.plantId === selectedPlantId)
        )
      ),
    [data.qualityInspections, selectedCompanyId, selectedPlantId]
  );

  const scopedWorkOrders = useMemo(
    () =>
      data.workOrders.filter(
        (wo) =>
          wo.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || wo.plantId === selectedPlantId)
      ),
    [data.workOrders, selectedCompanyId, selectedPlantId]
  );

  const scopedEntries = useMemo(
    () =>
      sortProductionEntriesNewestFirst(
        data.productionEntries.filter(
          (pe) =>
            pe.companyId === selectedCompanyId &&
            (selectedPlantId === 'all' || pe.plantId === selectedPlantId)
        )
      ),
    [data.productionEntries, selectedCompanyId, selectedPlantId]
  );

  // Compute remaining quantity awaiting inspection per Production Entry
  const getEntryAwaitingQty = (entryId: string, excludeInspectionId?: string): number => {
    const entry = data.productionEntries.find((pe) => pe.id === entryId);
    if (!entry) return 0;
    const used = data.qualityInspections
      .filter((q) => q.productionEntryId === entryId && q.id !== excludeInspectionId)
      .reduce((sum, q) => sum + q.inspectedQty, 0);
    return Math.max(0, entry.goodQty - used);
  };

  const entriesAwaitingInspection = useMemo(
    () =>
      scopedEntries
        .map((pe) => ({
          entry: pe,
          awaitingQty: getEntryAwaitingQty(pe.id),
        }))
        .filter((row) => row.awaitingQty > 0),
    [scopedEntries, data.qualityInspections]
  );

  const pendingInspectionRecords = useMemo(
    () =>
      scopedInspections.filter(
        (i) =>
          i.disposition === 'Pending' ||
          i.disposition === 'In Progress' ||
          i.disposition === 'Rework Required'
      ),
    [scopedInspections]
  );

  const getEmptyQualityForm = () => ({
    id: '',
    inspectionNumber: '',
    type: 'Final' as InspectionType,
    workOrderId: '',
    productionEntryId: '',
    inspectionDate: getLocalIsoDate(),
    inspectedQty: '',
    approvedQty: '',
    rejectedQty: '0',
    reworkQty: '0',
    defectCategory: '',
    defectDescription: '',
    disposition: 'Pending' as InspectionDisposition,
    checklistResults: DEFAULT_CHECKLIST(),
    remarks: '',
  });

  const [form, setForm] = useState(getEmptyQualityForm);

  const entriesForSelectedWO = useMemo(
    () =>
      scopedEntries.filter((pe) => !form.workOrderId || pe.workOrderId === form.workOrderId),
    [scopedEntries, form.workOrderId]
  );

  const currentAwaitingForFormEntry = useMemo(
    () =>
      form.productionEntryId
        ? getEntryAwaitingQty(form.productionEntryId, editingItem?.id)
        : 0,
    [form.productionEntryId, editingItem, data.qualityInspections]
  );

  const closeModal = () => {
    setModalOpen(false);
    setEditingItem(null);
    setFormError(null);
    setNewCriterionText('');
    setForm(getEmptyQualityForm());
  };

  const openCreateFromEntry = (entry?: ProductionEntry) => {
    setEditingItem(null);
    setFormError(null);
    setNewCriterionText('');

    if (entry) {
      const awaiting = getEntryAwaitingQty(entry.id);
      setForm({
        ...getEmptyQualityForm(),
        id: `qa-${Date.now().toString().slice(-5)}`,
        inspectionNumber: getNextInspectionNumber(data.qualityInspections),
        workOrderId: entry.workOrderId,
        productionEntryId: entry.id,
        inspectedQty: String(awaiting),
        approvedQty: String(awaiting),
        disposition: awaiting > 0 ? 'Passed' : 'Pending',
      });
    } else {
      setForm({
        ...getEmptyQualityForm(),
        id: `qa-${Date.now().toString().slice(-5)}`,
        inspectionNumber: getNextInspectionNumber(data.qualityInspections),
      });
    }
    setModalOpen(true);
  };

  useEffect(() => {
    const entryIdParam = searchParams.get('inspectEntryId');
    if (!entryIdParam) return;
    const matched = data.productionEntries.find((pe) => pe.id === entryIdParam);
    setActiveTab('pending');
    if (matched && isAuthorizedQualityUser) {
      openCreateFromEntry(matched);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, data.productionEntries, isAuthorizedQualityUser]);

  const openEdit = (item: QualityInspection) => {
    setEditingItem(item);
    setFormError(null);
    setNewCriterionText('');
    setForm({
      id: item.id,
      inspectionNumber: item.inspectionNumber,
      type: item.type,
      workOrderId: item.workOrderId ?? '',
      productionEntryId: item.productionEntryId ?? '',
      inspectionDate: item.inspectionDate,
      inspectedQty: String(item.inspectedQty),
      approvedQty: String(item.approvedQty),
      rejectedQty: String(item.rejectedQty),
      reworkQty: String(item.reworkQty),
      defectCategory: item.defectCategory,
      defectDescription: item.defectDescription ?? '',
      disposition: item.disposition,
      checklistResults:
        item.checklistResults && item.checklistResults.length > 0
          ? item.checklistResults.map((c) => ({ ...c }))
          : DEFAULT_CHECKLIST(),
      remarks: item.remarks,
    });
    setModalOpen(true);
  };

  const handleWOChange = (nextWOId: string) => {
    setFormError(null);
    const matchingEntries = scopedEntries.filter((pe) => pe.workOrderId === nextWOId);
    const bestEntry =
      matchingEntries.find((pe) => getEntryAwaitingQty(pe.id, editingItem?.id) > 0) ??
      matchingEntries[0];
    const awaiting = bestEntry ? getEntryAwaitingQty(bestEntry.id, editingItem?.id) : 0;
    setForm((prev) => ({
      ...prev,
      workOrderId: nextWOId,
      productionEntryId: bestEntry?.id ?? '',
      inspectedQty: String(awaiting),
      approvedQty: String(awaiting),
      rejectedQty: '0',
      reworkQty: '0',
      disposition: awaiting > 0 ? 'Passed' : 'Pending',
    }));
  };

  const handleEntryChange = (nextEntryId: string) => {
    setFormError(null);
    const entry = data.productionEntries.find((pe) => pe.id === nextEntryId);
    const awaiting = nextEntryId ? getEntryAwaitingQty(nextEntryId, editingItem?.id) : 0;
    setForm((prev) => ({
      ...prev,
      productionEntryId: nextEntryId,
      workOrderId: entry?.workOrderId ?? prev.workOrderId,
      inspectedQty: String(awaiting),
      approvedQty: String(awaiting),
      rejectedQty: '0',
      reworkQty: '0',
      disposition: awaiting > 0 ? 'Passed' : 'Pending',
    }));
  };

  const numInspected = Number(form.inspectedQty);
  const numPassed = Number(form.approvedQty);
  const numRejected = Number(form.rejectedQty);
  const numRework = Number(form.reworkQty);
  const splitSum =
    (Number.isFinite(numPassed) ? numPassed : 0) +
    (Number.isFinite(numRejected) ? numRejected : 0) +
    (Number.isFinite(numRework) ? numRework : 0);

  const suggestDispositionFromCounts = (
    insp: number,
    pass: number,
    rej: number,
    rew: number
  ): InspectionDisposition => {
    if (pass + rej + rew !== insp || insp <= 0) return form.disposition;
    if (pass === insp) return 'Passed';
    if (rej === insp) return 'Rejected';
    if (rew > 0 && pass === 0 && rej === 0) return 'Rework Required';
    if (pass > 0 && (rej > 0 || rew > 0)) return 'Partially Passed';
    if (rew > 0) return 'Rework Required';
    return 'Rejected';
  };

  const updateChecklistResult = (
    idx: number,
    result: QualityChecklistItem['result']
  ) => {
    setForm((prev) => {
      const next = [...prev.checklistResults];
      next[idx] = { ...next[idx], result };
      return { ...prev, checklistResults: next };
    });
  };

  const updateChecklistNotes = (idx: number, notes: string) => {
    setForm((prev) => {
      const next = [...prev.checklistResults];
      next[idx] = { ...next[idx], notes };
      return { ...prev, checklistResults: next };
    });
  };

  const addChecklistCriterion = () => {
    const text = newCriterionText.trim();
    if (!text) return;
    setForm((prev) => ({
      ...prev,
      checklistResults: [
        ...prev.checklistResults,
        { id: `chk-${Date.now()}`, criterion: text, result: 'Pass' },
      ],
    }));
    setNewCriterionText('');
  };

  const saveInspection = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isAuthorizedQualityUser) {
      setFormError('Only authorized Quality Manager / Inspector users can approve inspections.');
      return;
    }
    if (!form.inspectionNumber.trim()) {
      setFormError('Inspection ID is required.');
      return;
    }
    const normalizedInspNo = form.inspectionNumber.trim().toLowerCase();
    const dupInspNo = data.qualityInspections.some(
      (q) =>
        q.companyId === selectedCompanyId &&
        q.inspectionNumber.trim().toLowerCase() === normalizedInspNo &&
        q.id !== editingItem?.id
    );
    if (dupInspNo) {
      setFormError(`Inspection ID "${form.inspectionNumber.trim().toUpperCase()}" already exists.`);
      return;
    }
    if (!form.workOrderId) {
      setFormError('Work Order is required.');
      return;
    }
    if (!form.productionEntryId) {
      setFormError('Production Entry is required to track awaiting inspection quantities.');
      return;
    }
    if (
      !Number.isFinite(numInspected) ||
      !Number.isFinite(numPassed) ||
      !Number.isFinite(numRejected) ||
      !Number.isFinite(numRework) ||
      numInspected <= 0 ||
      numPassed < 0 ||
      numRejected < 0 ||
      numRework < 0
    ) {
      setFormError('Inspected Quantity must be greater than zero and counts cannot be negative.');
      return;
    }
    if (numInspected > currentAwaitingForFormEntry) {
      setFormError(
        `Inspected Quantity (${numInspected}) cannot exceed available quantity awaiting inspection (${currentAwaitingForFormEntry}).`
      );
      return;
    }
    const isOpenStatus =
      form.disposition === 'Pending' || form.disposition === 'In Progress';
    if ((!isOpenStatus || splitSum > 0) && splitSum !== numInspected) {
      setFormError(
        `Passed (${numPassed}) + Rejected (${numRejected}) + Rework (${numRework}) = ${splitSum}, which must equal Inspected Quantity (${numInspected}).`
      );
      return;
    }
    if ((numRejected > 0 || numRework > 0) && !form.defectDescription.trim()) {
      setFormError(
        'Enter a Defect Description when Rejected or Rework quantities are recorded.'
      );
      return;
    }

    const wo = data.workOrders.find((w) => w.id === form.workOrderId);
    const entry = data.productionEntries.find((pe) => pe.id === form.productionEntryId);

    const res = recordQualityInspection({
      id: editingItem?.id ?? form.id,
      companyId: selectedCompanyId,
      plantId: wo?.plantId ?? entry?.plantId ?? 'plant-1',
      inspectionNumber: form.inspectionNumber.trim().toUpperCase(),
      type: form.type,
      workOrderId: wo?.id,
      workOrderNumber: wo?.workOrderNumber,
      productionEntryId: entry?.id,
      productionEntryNumber: entry?.entryNumber,
      referenceCode: wo?.workOrderNumber ?? entry?.workOrderNumber ?? '',
      batchNumber:
        editingItem?.batchNumber ??
        `BTH-${(wo?.workOrderNumber ?? 'QA').slice(-4)}-${form.inspectionDate.slice(-2)}`,
      productId: wo?.productId ?? entry?.productId,
      productName: wo?.productName ?? entry?.productName ?? 'Product',
      inspectedQty: numInspected,
      approvedQty: numPassed,
      heldQty: 0,
      reworkQty: numRework,
      rejectedQty: numRejected,
      defectCategory:
        numRejected === 0 &&
        numRework === 0 &&
        (!form.defectCategory.trim() || form.defectCategory.trim() === 'None')
          ? 'None'
          : form.defectCategory.trim() || 'Process Defect',
      defectDescription: form.defectDescription.trim() || 'No defects observed.',
      inspectorId: currentUser?.id,
      inspectorName: currentUser?.name ?? 'Quality Inspector',
      inspectionDate: form.inspectionDate,
      createdAt: editingItem?.createdAt,
      disposition: form.disposition,
      checklistResults: form.checklistResults,
      remarks: form.remarks.trim(),
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save inspection record.');
      return;
    }

    closeModal();
  };

  // Summary metrics
  const totalInspected = scopedInspections.reduce((a, i) => a + i.inspectedQty, 0);
  const totalPassed = scopedInspections.reduce((a, i) => a + i.approvedQty, 0);
  const totalRejected = scopedInspections.reduce((a, i) => a + i.rejectedQty, 0);
  const totalRework = scopedInspections.reduce((a, i) => a + i.reworkQty, 0);
  const passRate = totalInspected > 0 ? (totalPassed / totalInspected) * 100 : 0;

  const trendInspections = useMemo(
    () => scopedInspections.filter((i) => isDateInRange(i.inspectionDate, trendDateRange)),
    [scopedInspections, trendDateRange]
  );

  const trendAwaitingBatches = useMemo(
    () =>
      entriesAwaitingInspection.filter(({ entry }) =>
        isDateInRange(entry.entryDate, trendDateRange)
      ),
    [entriesAwaitingInspection, trendDateRange]
  );

  const trendPoints = useMemo<QualityTrendPoint[]>(() => {
    const map = new Map<string, { passed: number; rework: number; rejected: number }>();
    trendInspections.forEach((q) => {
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
  }, [trendInspections]);

  const defectCategorySegments = useMemo(() => {
    const counts = new Map<string, number>();
    trendInspections
      .filter((i) => i.rejectedQty + i.reworkQty > 0)
      .forEach((i) => {
        const cat = i.defectCategory || 'Other Defect';
        counts.set(cat, (counts.get(cat) ?? 0) + i.rejectedQty + i.reworkQty);
      });
    const palette = ['bg-red-600', 'bg-amber-500', 'bg-blue-600', 'bg-slate-600'];
    return Array.from(counts.entries()).map(([label, count], idx) => ({
      label,
      count,
      colorClass: palette[idx % palette.length],
    }));
  }, [trendInspections]);

  const columns: DataColumn<QualityInspection>[] = [
    {
      key: 'number',
      header: 'Inspection / Date',
      sortable: true,
      sortValue: (i) => i.createdAt || i.inspectionDate,
      render: (i) => {
        const timeStr = formatCreatedTime12h(i.createdAt);
        return (
          <div>
            <div className="font-mono text-xs font-semibold text-slate-900">
              {i.inspectionNumber}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {formatDateShort(i.inspectionDate)}
              {timeStr ? ` · ${timeStr}` : ''} · {i.inspectorName}
            </div>
          </div>
        );
      },
    },
    {
      key: 'product',
      header: 'Work Order / Product / Entry',
      sortable: true,
      sortValue: (i) => i.productName,
      render: (i) => (
        <div>
          <div className="font-medium text-slate-900">{i.productName}</div>
          <div className="text-xs font-mono text-slate-500">
            {i.workOrderNumber || i.referenceCode}
            {i.productionEntryNumber ? ` · ${i.productionEntryNumber}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'inspected',
      header: 'Inspected',
      align: 'right',
      sortable: true,
      sortValue: (i) => i.inspectedQty,
      render: (i) => (
        <span className="tabular-nums font-medium">{formatNumber(i.inspectedQty)}</span>
      ),
    },
    {
      key: 'approved',
      header: 'Passed',
      align: 'right',
      sortable: true,
      sortValue: (i) => i.approvedQty,
      render: (i) => (
        <span className="tabular-nums font-semibold text-emerald-700">
          {formatNumber(i.approvedQty)}
        </span>
      ),
    },
    {
      key: 'rework',
      header: 'Rework',
      align: 'right',
      sortable: true,
      sortValue: (i) => i.reworkQty,
      render: (i) => (
        <span
          className={`tabular-nums ${
            i.reworkQty > 0 ? 'font-medium text-amber-700' : 'text-slate-400'
          }`}
        >
          {formatNumber(i.reworkQty)}
        </span>
      ),
    },
    {
      key: 'rejected',
      header: 'Rejected',
      align: 'right',
      sortable: true,
      sortValue: (i) => i.rejectedQty,
      render: (i) => (
        <span
          className={`tabular-nums ${
            i.rejectedQty > 0 ? 'font-medium text-red-700' : 'text-slate-400'
          }`}
        >
          {formatNumber(i.rejectedQty)}
        </span>
      ),
    },
    {
      key: 'fg',
      header: 'FG Eligible',
      render: (i) =>
        i.eligibleForFinishedGoods && i.approvedQty > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <PackageCheck className="w-3.5 h-3.5" />
            <span>{formatNumber(i.approvedQty)}</span>
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'disposition',
      header: 'Status',
      sortable: true,
      sortValue: (i) => i.disposition,
      render: (i) => <StatusBadge status={i.disposition} />,
    },
  ];

  const uniqueWorkOrderOptions = useMemo(() => {
    const map = new Map<string, string>();
    scopedInspections.forEach((i) => {
      const code = i.workOrderNumber || i.referenceCode;
      if (code) map.set(code, code);
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [scopedInspections]);

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          isAuthorizedQualityUser
            ? 'Quality · Inspections, Checklist, Defects & Release'
            : 'Quality · Read-Only Inspection Overview'
        }
        title="Quality Assurance"
        description="Inspect completed production quantities, log quality checklists and defects, separate rework from rejections, and release approved units for Finished Goods."
        actions={
          isAuthorizedQualityUser ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => openCreateFromEntry()}
            >
              Create Inspection
            </Button>
          ) : undefined
        }
      />

      {!isAuthorizedQualityUser && (
        <div className="px-4 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700">
          Read-only view: Only an authorized <strong>Quality Manager / Inspector</strong>{' '}
          can create, edit, or approve quality inspections.
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending Queue"
          value={entriesAwaitingInspection.length + pendingInspectionRecords.length}
          detail={`${entriesAwaitingInspection.length} production lots awaiting · ${pendingInspectionRecords.length} open records`}
          tone={
            entriesAwaitingInspection.length + pendingInspectionRecords.length > 0
              ? 'warning'
              : 'positive'
          }
          icon={<Clock className="w-4 h-4" />}
        />
        <StatCard
          label="Quality Pass Rate"
          value={formatPercent(passRate)}
          detail={`${formatNumber(totalPassed)} passed / ${formatNumber(totalInspected)} inspected`}
          tone={passRate >= 90 ? 'positive' : 'warning'}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Rejected Units"
          value={formatNumber(totalRejected)}
          detail="Permanently excluded from Finished Goods"
          tone={totalRejected > 0 ? 'critical' : 'neutral'}
          icon={<XCircle className="w-4 h-4" />}
        />
        <StatCard
          label="Rework Units"
          value={formatNumber(totalRework)}
          detail="Recorded separately for rework processing"
          tone={totalRework > 0 ? 'warning' : 'neutral'}
          icon={<RefreshCw className="w-4 h-4" />}
        />
      </div>

      {/* Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'pending'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>
            Pending Inspections (
            {entriesAwaitingInspection.length + pendingInspectionRecords.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          <span>Inspection History ({scopedInspections.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('trends')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'trends'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Quality Dashboard &amp; Rejection Trends</span>
        </button>
      </div>

      {/* Tab 1: Pending Inspections & Production Entries Awaiting Inspection */}
      {activeTab === 'pending' && (
        <div className="space-y-6">
          <Card
            title="Completed Production Quantities Awaiting Inspection"
            subtitle="Production entries with uninspected good units ready for QA verification"
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Production Entry</th>
                    <th className="px-4 py-3">Work Order &amp; Product</th>
                    <th className="px-4 py-3">Shift &amp; Operator</th>
                    <th className="px-4 py-3">Supervisor Review</th>
                    <th className="px-4 py-3 text-right">Entry Good Qty</th>
                    <th className="px-4 py-3 text-right">Awaiting Inspection</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {entriesAwaitingInspection.map(({ entry, awaitingQty }) => {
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
                          <div className="font-medium text-slate-900">
                            {entry.productName}
                          </div>
                          <div className="text-xs font-mono text-slate-500">
                            {entry.workOrderNumber}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="text-slate-900 font-medium">
                            {entry.operatorName}
                          </div>
                          <div className="text-slate-500">{entry.shiftName}</div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={entry.reviewStatus} />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-xs text-slate-600">
                          {formatNumber(entry.goodQty)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <span className="font-semibold text-amber-700">
                            {formatNumber(awaitingQty)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isAuthorizedQualityUser ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => openCreateFromEntry(entry)}
                            >
                              Inspect Batch
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400">QA Only</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {entriesAwaitingInspection.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-sm text-slate-500"
                      >
                        All completed production entries have been assigned to inspections.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card
            title="Open & Rework Inspection Records"
            subtitle="Inspections currently Pending, In Progress, or marked Rework Required"
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Inspection ID</th>
                    <th className="px-4 py-3">Work Order &amp; Product</th>
                    <th className="px-4 py-3 text-right">Inspected Qty</th>
                    <th className="px-4 py-3 text-right">Rework / Rej</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pendingInspectionRecords.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {item.inspectionNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.productionEntryNumber || item.referenceCode}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {item.productName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.workOrderNumber || item.referenceCode} ·{' '}
                          {formatDateShort(item.inspectionDate)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium">
                        {formatNumber(item.inspectedQty)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs">
                        <span className="text-amber-700">{item.reworkQty} rw</span> /{' '}
                        <span className="text-red-700">{item.rejectedQty} rej</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.disposition} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewingItem(item)}
                        >
                          View
                        </Button>
                        {isAuthorizedQualityUser && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEdit(item)}
                          >
                            Update / Approve
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {pendingInspectionRecords.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-sm text-slate-500"
                      >
                        No open Pending, In Progress, or Rework Required inspections.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Tab 2: Inspection History */}
      {activeTab === 'history' && (
        <DataTable
          rows={scopedInspections}
          columns={columns}
          searchPlaceholder="Search inspections by ID, work order, entry, product, or defect..."
          searchPredicate={(i, q) =>
            i.inspectionNumber.toLowerCase().includes(q) ||
            i.productName.toLowerCase().includes(q) ||
            (i.workOrderNumber || i.referenceCode).toLowerCase().includes(q) ||
            (i.productionEntryNumber ?? '').toLowerCase().includes(q) ||
            (i.defectDescription ?? i.defectCategory).toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'workOrder',
              label: 'Work Order',
              options: uniqueWorkOrderOptions,
              predicate: (i, v) => (i.workOrderNumber || i.referenceCode) === v,
            },
            {
              key: 'disposition',
              label: 'Inspection Status',
              options: ALL_INSPECTION_STATUSES.map((s) => ({ label: s, value: s })),
              predicate: (i, v) => i.disposition === v,
            },
          ]}
          onView={(i) => setViewingItem(i)}
          onEdit={isAuthorizedQualityUser ? openEdit : undefined}
          onDelete={isAuthorizedQualityUser ? (i) => setDeletingItem(i) : undefined}
        />
      )}

      {/* Tab 3: Quality Dashboard & Rejection Trends */}
      {activeTab === 'trends' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Showing QA metrics &amp; uninspected production entries for:{' '}
              <strong className="text-slate-900">
                {DATE_RANGE_OPTIONS.find((o) => o.key === trendDateRange)?.label}
              </strong>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {DATE_RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTrendDateRange(opt.key)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    trendDateRange === opt.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7">
              <Card
                title="Inspection Rejection & Rework Trend"
                subtitle="Daily Passed, Rework, and Rejected units across inspections"
                className="h-full"
              >
                <QualityTrendChart data={trendPoints} />
              </Card>
            </div>
            <div className="lg:col-span-5">
              <Card
                title="Defect Category Distribution"
                subtitle="Combined rework and rejected units by defect type"
                className="h-full"
              >
                <div className="h-full flex flex-col justify-between gap-4">
                  <StatusDistributionChart
                    segments={defectCategorySegments}
                    unitLabel="units"
                    emptyMessage="Zero defects recorded in the selected scope."
                  />
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span>Total Defect Units</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatNumber(
                        defectCategorySegments.reduce((sum, s) => sum + s.count, 0)
                      )}{' '}
                      units
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </div>

          <Card
            title="Production Entries Pending QA Inspection"
            subtitle="Completed production lots submitted by operators within the selected date range"
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Production Entry</th>
                    <th className="px-4 py-3">Work Order &amp; Product</th>
                    <th className="px-4 py-3">Operator &amp; Shift</th>
                    <th className="px-4 py-3">Supervisor Review</th>
                    <th className="px-4 py-3 text-right">Awaiting QA</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {trendAwaitingBatches.map(({ entry, awaitingQty }) => {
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
                          <div className="font-medium text-slate-900">
                            {entry.productName}
                          </div>
                          <div className="text-xs font-mono text-slate-500">
                            {entry.workOrderNumber}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-medium text-slate-900">
                            {entry.operatorName}
                          </div>
                          <div className="text-slate-500">{entry.shiftName}</div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={entry.reviewStatus} />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <span className="font-semibold text-amber-700">
                            {formatNumber(awaitingQty)} units
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isAuthorizedQualityUser ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setActiveTab('pending');
                                openCreateFromEntry(entry);
                              }}
                            >
                              Inspect Batch
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400">QA Only</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {trendAwaitingBatches.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-xs text-slate-500"
                      >
                        No uninspected production lots in this date range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* View Inspection Drawer */}
      <Drawer
        open={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        title={viewingItem?.inspectionNumber ?? ''}
        subtitle={`${viewingItem?.workOrderNumber || viewingItem?.referenceCode || ''} · ${
          viewingItem?.productName ?? ''
        }`}
        footer={
          viewingItem ? (
            <div className="flex flex-wrap items-center gap-2">
              {isAuthorizedQualityUser && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = viewingItem;
                    setViewingItem(null);
                    openEdit(target);
                  }}
                >
                  Edit / Update Status
                </Button>
              )}
              {viewingItem.eligibleForFinishedGoods && viewingItem.approvedQty > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setViewingItem(null);
                    navigate('/finished-goods');
                  }}
                >
                  View Finished Goods
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {viewingItem && (
          <div className="space-y-5">
            <div className="space-y-1">
              <DetailRow label="Inspection ID" value={viewingItem.inspectionNumber} />
              <DetailRow
                label="Work Order"
                value={viewingItem.workOrderNumber || viewingItem.referenceCode}
              />
              <DetailRow label="Product" value={viewingItem.productName} />
              <DetailRow
                label="Production Entry"
                value={viewingItem.productionEntryNumber || '—'}
              />
              <DetailRow
                label="Inspection Date"
                value={formatDateShort(viewingItem.inspectionDate)}
              />
              <DetailRow label="Inspector" value={viewingItem.inspectorName} />
              <DetailRow
                label="Inspected Quantity"
                value={formatNumber(viewingItem.inspectedQty)}
              />
              <DetailRow
                label="Passed Quantity"
                value={
                  <span className="font-semibold text-emerald-700">
                    {formatNumber(viewingItem.approvedQty)}
                  </span>
                }
              />
              <DetailRow
                label="Rejected Quantity"
                value={
                  <span className="text-red-700">
                    {formatNumber(viewingItem.rejectedQty)}
                  </span>
                }
              />
              <DetailRow
                label="Rework Quantity"
                value={
                  <span className="text-amber-700">
                    {formatNumber(viewingItem.reworkQty)}
                  </span>
                }
              />
              <DetailRow label="Defect Category" value={viewingItem.defectCategory} />
              <DetailRow
                label="Defect Description"
                value={viewingItem.defectDescription || '—'}
              />
              <DetailRow
                label="Inspection Status"
                value={<StatusBadge status={viewingItem.disposition} />}
              />
              <DetailRow
                label="Finished Goods Eligible"
                value={
                  viewingItem.eligibleForFinishedGoods && viewingItem.approvedQty > 0
                    ? `Yes (${formatNumber(viewingItem.approvedQty)} good units released)`
                    : 'No'
                }
              />
            </div>

            {viewingItem.checklistResults && viewingItem.checklistResults.length > 0 && (
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <h3 className="text-xs font-semibold text-slate-900">
                  Quality Checklist Results
                </h3>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  {viewingItem.checklistResults.map((chk) => (
                    <div
                      key={chk.id}
                      className="px-3 py-2 flex items-start justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-medium text-slate-800">{chk.criterion}</div>
                        {chk.notes && (
                          <div className="text-slate-500 mt-0.5">{chk.notes}</div>
                        )}
                      </div>
                      <StatusBadge
                        status={chk.result === 'Fail' ? 'Rejected' : chk.result}
                        showIcon={false}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {viewingItem.remarks && (
              <div className="border-t border-slate-200 pt-4">
                <h3 className="text-xs font-semibold text-slate-900 mb-1.5">Remarks</h3>
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {viewingItem.remarks}
                </p>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Create / Edit Inspection Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={
          editingItem
            ? `Inspect / Update · ${editingItem.inspectionNumber}`
            : 'Create Quality Inspection Record'
        }
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" form="qa-form" variant="primary" size="sm">
              {editingItem ? 'Save Inspection' : 'Submit Inspection'}
            </Button>
          </>
        }
      >
        <form id="qa-form" onSubmit={saveInspection} noValidate autoComplete="off" className="space-y-4">
          {formError && (
            <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Inspection ID *
              </label>
              <input
                value={form.inspectionNumber}
                onChange={(e) =>
                  setForm({ ...form, inspectionNumber: e.target.value })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Inspection Date *
              </label>
              <input
                type="date"
                value={form.inspectionDate}
                onChange={(e) => setForm({ ...form, inspectionDate: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Inspector
              </label>
              <input
                disabled
                value={currentUser?.name ?? 'Quality Inspector'}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Work Order *
              </label>
              <select
                value={form.workOrderId}
                onChange={(e) => handleWOChange(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Work Order</option>
                {scopedWorkOrders.map((wo) => (
                  <option key={wo.id} value={wo.id}>
                    {wo.workOrderNumber} — {wo.productName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Production Entry * (Awaiting: {formatNumber(currentAwaitingForFormEntry)})
              </label>
              <select
                value={form.productionEntryId}
                onChange={(e) => handleEntryChange(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Production Entry</option>
                {entriesForSelectedWO.map((pe) => {
                  const awaiting = getEntryAwaitingQty(pe.id, editingItem?.id);
                  return (
                    <option key={pe.id} value={pe.id}>
                      {pe.entryNumber} ({formatDateShort(pe.entryDate)} · {awaiting} of{' '}
                      {pe.goodQty} awaiting)
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Inspected Qty *
              </label>
              <input
                type="number"
                min={0}
                value={form.inspectedQty}
                onChange={(e) => {
                  setFormError(null);
                  setForm({ ...form, inspectedQty: e.target.value });
                }}
                className="w-full h-9 px-2.5 text-sm font-semibold border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Passed Qty *
              </label>
              <input
                type="number"
                min={0}
                value={form.approvedQty}
                onChange={(e) => {
                  setFormError(null);
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    approvedQty: val,
                    disposition: suggestDispositionFromCounts(
                      Number(prev.inspectedQty),
                      Number(val),
                      Number(prev.rejectedQty),
                      Number(prev.reworkQty)
                    ),
                  }));
                }}
                className="w-full h-9 px-2.5 text-sm font-semibold text-emerald-700 border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rejected Qty *
              </label>
              <input
                type="number"
                min={0}
                value={form.rejectedQty}
                onChange={(e) => {
                  setFormError(null);
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    rejectedQty: val,
                    disposition: suggestDispositionFromCounts(
                      Number(prev.inspectedQty),
                      Number(prev.approvedQty),
                      Number(val),
                      Number(prev.reworkQty)
                    ),
                  }));
                }}
                className="w-full h-9 px-2.5 text-sm font-semibold text-red-700 border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rework Qty *
              </label>
              <input
                type="number"
                min={0}
                value={form.reworkQty}
                onChange={(e) => {
                  setFormError(null);
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    reworkQty: val,
                    disposition: suggestDispositionFromCounts(
                      Number(prev.inspectedQty),
                      Number(prev.approvedQty),
                      Number(prev.rejectedQty),
                      Number(val)
                    ),
                  }));
                }}
                className="w-full h-9 px-2.5 text-sm font-semibold text-amber-700 border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div
            className={`p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
              splitSum === numInspected && numInspected > 0
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <span className="tabular-nums">
              Passed + Rejected + Rework = <strong>{splitSum}</strong> / Inspected{' '}
              <strong>{Number.isFinite(numInspected) ? numInspected : 0}</strong> (Max
              awaiting: {formatNumber(currentAwaitingForFormEntry)})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    approvedQty: prev.inspectedQty,
                    rejectedQty: '0',
                    reworkQty: '0',
                    disposition: 'Passed',
                  }))
                }
                className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                All Pass
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    approvedQty: '0',
                    rejectedQty: '0',
                    reworkQty: prev.inspectedQty,
                    disposition: 'Rework Required',
                  }))
                }
                className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                All Rework
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    approvedQty: '0',
                    rejectedQty: prev.inspectedQty,
                    reworkQty: '0',
                    disposition: 'Rejected',
                  }))
                }
                className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                All Reject
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Inspection Status *
              </label>
              <select
                value={form.disposition}
                onChange={(e) =>
                  setForm({
                    ...form,
                    disposition: e.target.value as InspectionDisposition,
                  })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                {ALL_INSPECTION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Defect Category
              </label>
              <input
                value={form.defectCategory}
                onChange={(e) => setForm({ ...form, defectCategory: e.target.value })}
                placeholder="e.g., Bearing Seating Fit, None"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Defect Description{' '}
              {numRejected > 0 || numRework > 0 ? '*' : '(if any defects found)'}
            </label>
            <input
              value={form.defectDescription}
              onChange={(e) => setForm({ ...form, defectDescription: e.target.value })}
              placeholder="Describe defects observed for rejected or rework quantities..."
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {/* Quality Checklist Results */}
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                Quality Checklist Results
              </span>
              <span className="text-[11px] text-slate-500">
                {form.checklistResults.filter((c) => c.result === 'Pass').length} /{' '}
                {form.checklistResults.length} passed
              </span>
            </div>
            <div className="space-y-2">
              {form.checklistResults.map((chk, idx) => (
                <div
                  key={chk.id}
                  className="bg-white border border-slate-200 rounded-md p-2 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-800">
                      {chk.criterion}
                    </span>
                    <div className="inline-flex rounded-md border border-slate-200 overflow-hidden text-[11px]">
                      {(['Pass', 'Fail', 'N/A'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => updateChecklistResult(idx, opt)}
                          className={`px-2 py-0.5 font-medium cursor-pointer ${
                            chk.result === opt
                              ? opt === 'Pass'
                                ? 'bg-emerald-600 text-white'
                                : opt === 'Fail'
                                ? 'bg-red-600 text-white'
                                : 'bg-slate-700 text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    value={chk.notes ?? ''}
                    onChange={(e) => updateChecklistNotes(idx, e.target.value)}
                    placeholder="Optional check observation..."
                    className="w-full h-7 px-2 text-xs border border-slate-200 rounded"
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                value={newCriterionText}
                onChange={(e) => setNewCriterionText(e.target.value)}
                placeholder="Add checklist criterion..."
                className="flex-1 h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addChecklistCriterion}
              >
                Add Check
              </Button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Remarks
            </label>
            <textarea
              rows={2}
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="Disposition notes and finished goods release guidance..."
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={() => deletingItem && deleteQualityInspection(deletingItem.id)}
        title="Delete Inspection Record?"
        description={`Remove inspection "${deletingItem?.inspectionNumber}"?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
