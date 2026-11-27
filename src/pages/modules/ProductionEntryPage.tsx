import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  History,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { getModuleAccess } from '../../config/roles';
import {
  getNextProductionEntryNumber,
  sortProductionEntriesNewestFirst,
  useAppState,
} from '../../context/AppStateContext';
import {
  ProductionEntry,
  ProductionEntryReviewStatus,
  UserRole,
} from '../../types';
import {
  formatCreatedTime12h,
  formatDateShort,
  formatNumber,
  formatTime12h,
  getLocalIsoDate,
} from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const ProductionEntryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    recordProductionEntry,
    reviewProductionEntry,
  } = useAppState();

  const canRecordEntry =
    currentUser?.role === UserRole.OPERATOR ||
    currentUser?.role === UserRole.SUPERVISOR ||
    currentUser?.role === UserRole.PRODUCTION_MANAGER;

  const canReviewEntries =
    currentUser?.role === UserRole.SUPERVISOR ||
    currentUser?.role === UserRole.PRODUCTION_MANAGER;

  const isOperatorRole = currentUser?.role === UserRole.OPERATOR;
  const isAuthorizedOverrunApprover =
    currentUser?.role === UserRole.PRODUCTION_MANAGER ||
    currentUser?.role === UserRole.SUPER_ADMIN;

  // Active Work Orders eligible for recording production entries
  const activeWorkOrders = useMemo(
    () =>
      data.workOrders.filter((wo) => {
        if (wo.companyId !== selectedCompanyId) return false;
        if (selectedPlantId !== 'all' && wo.plantId !== selectedPlantId) return false;
        const isActive =
          wo.status === 'In Progress' || wo.status === 'Ready for Production';
        if (!isActive) return false;
        if (isOperatorRole && currentUser) {
          const linkedShift = data.shifts.find((s) => s.id === wo.shiftId);
          return (
            wo.assignedOperatorIds.includes(currentUser.id) ||
            Boolean(linkedShift?.assignedOperatorIds.includes(currentUser.id))
          );
        }
        return true;
      }),
    [data.workOrders, data.shifts, selectedCompanyId, selectedPlantId, isOperatorRole, currentUser]
  );

  const companyShifts = useMemo(
    () =>
      data.shifts.filter(
        (s) =>
          s.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || s.plantId === selectedPlantId)
      ),
    [data.shifts, selectedCompanyId, selectedPlantId]
  );

  const companyOperators = useMemo(
    () =>
      data.users.filter(
        (u) =>
          u.companyId === selectedCompanyId &&
          u.role === UserRole.OPERATOR &&
          u.status === 'Active'
      ),
    [data.users, selectedCompanyId]
  );

  const scopedEntries = useMemo(
    () =>
      sortProductionEntriesNewestFirst(
        data.productionEntries.filter((pe) => {
          if (pe.companyId !== selectedCompanyId) return false;
          if (isOperatorRole && currentUser) {
            return pe.operatorId === currentUser.id;
          }
          if (selectedPlantId !== 'all' && pe.plantId !== selectedPlantId) return false;
          return true;
        })
      ),
    [data.productionEntries, selectedCompanyId, selectedPlantId, isOperatorRole, currentUser]
  );

  // Simple Operator-Friendly Form State
  const [formOpen, setFormOpen] = useState<boolean>(isOperatorRole);
  const [entryNumber, setEntryNumber] = useState(() =>
    getNextProductionEntryNumber(data.productionEntries)
  );
  const [workOrderId, setWorkOrderId] = useState<string>('');
  const [shiftId, setShiftId] = useState<string>('');
  const [operatorId, setOperatorId] = useState<string>(
    isOperatorRole && currentUser ? currentUser.id : ''
  );
  const [entryDate, setEntryDate] = useState<string>(() => getLocalIsoDate());
  const [producedQty, setProducedQty] = useState<string>('');
  const [goodQty, setGoodQty] = useState<string>('');
  const [rejectedQty, setRejectedQty] = useState<string>('0');
  const [remarks, setRemarks] = useState<string>('');
  const [approveOverrun, setApproveOverrun] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // History Date filter & Drawer/Review state
  const [dateFilter, setDateFilter] = useState<string>('');
  const [viewingEntry, setViewingEntry] = useState<ProductionEntry | null>(null);
  const [reviewingEntry, setReviewingEntry] = useState<ProductionEntry | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'Reviewed' | 'Flagged'>('Reviewed');
  const [reviewRemarks, setReviewRemarks] = useState('');

  const resetEntryForm = (overrides?: { shiftId?: string; workOrderId?: string }) => {
    setEntryNumber(getNextProductionEntryNumber(data.productionEntries));
    setWorkOrderId(overrides?.workOrderId ?? '');
    setShiftId(overrides?.shiftId ?? '');
    setOperatorId(isOperatorRole && currentUser ? currentUser.id : '');
    setEntryDate(getLocalIsoDate());
    setProducedQty('');
    setGoodQty('');
    setRejectedQty('0');
    setRemarks('');
    setApproveOverrun(false);
    setFormError(null);
  };

  // Keep workOrderId / shiftId synchronized if ?shiftId= query param arrives
  useEffect(() => {
    const paramShiftId = searchParams.get('shiftId');
    if (paramShiftId) {
      const matchingWO = activeWorkOrders.find((wo) => wo.shiftId === paramShiftId);
      resetEntryForm({
        shiftId: paramShiftId,
        workOrderId: matchingWO?.id ?? '',
      });
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, activeWorkOrders]);

  useEffect(() => {
    if (isOperatorRole && currentUser) {
      setOperatorId(currentUser.id);
      setFormOpen(true);
    } else {
      setOperatorId('');
    }
    setEntryDate(getLocalIsoDate());
  }, [currentUser?.id, isOperatorRole, selectedCompanyId]);

  useEffect(() => {
    setEntryNumber(getNextProductionEntryNumber(data.productionEntries));
  }, [data.productionEntries]);

  useEffect(() => {
    if (workOrderId && !activeWorkOrders.some((w) => w.id === workOrderId)) {
      setWorkOrderId('');
      setShiftId('');
    }
  }, [activeWorkOrders, workOrderId]);

  const selectedWO = activeWorkOrders.find((wo) => wo.id === workOrderId);

  const handleWorkOrderSelect = (nextWOId: string) => {
    setWorkOrderId(nextWOId);
    setFormError(null);
    const wo = activeWorkOrders.find((w) => w.id === nextWOId);
    if (wo) {
      setShiftId(wo.shiftId);
    } else {
      setShiftId('');
    }
  };

  const numProduced = Number(producedQty);
  const numGood = Number(goodQty);
  const numRejected = Number(rejectedQty);
  const hasNegative =
    (producedQty !== '' && numProduced < 0) ||
    (goodQty !== '' && numGood < 0) ||
    (rejectedQty !== '' && numRejected < 0);
  const sumMatchesProduced =
    Number.isFinite(numProduced) &&
    Number.isFinite(numGood) &&
    Number.isFinite(numRejected) &&
    numProduced > 0 &&
    numGood + numRejected === numProduced;

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    if (!selectedWO) {
      setFormError('Select an active work order (Ready for Production or In Progress).');
      return;
    }
    if (!shiftId) {
      setFormError('Select the production shift.');
      return;
    }
    const chosenOperator =
      isOperatorRole && currentUser
        ? currentUser
        : data.users.find((u) => u.id === operatorId);
    if (!chosenOperator) {
      setFormError('Select an operator.');
      return;
    }
    if (!entryDate) {
      setFormError('Production Date is required.');
      return;
    }
    if (
      producedQty.trim() === '' ||
      goodQty.trim() === '' ||
      rejectedQty.trim() === '' ||
      !Number.isFinite(numProduced) ||
      !Number.isFinite(numGood) ||
      !Number.isFinite(numRejected) ||
      numProduced < 0 ||
      numGood < 0 ||
      numRejected < 0
    ) {
      setFormError('Enter valid non-negative quantities.');
      return;
    }
    if (numProduced <= 0) {
      setFormError('Produced Quantity must be greater than zero.');
      return;
    }
    if (numGood + numRejected !== numProduced) {
      setFormError(
        `Good Quantity (${numGood}) + Rejected Quantity (${numRejected}) = ${
          numGood + numRejected
        }, which must equal Produced Quantity (${numProduced}).`
      );
      return;
    }

    const trimmedEntryNo = entryNumber.trim();
    if (
      trimmedEntryNo &&
      data.productionEntries.some(
        (pe) =>
          pe.companyId === selectedWO.companyId &&
          pe.entryNumber.toLowerCase() === trimmedEntryNo.toLowerCase()
      )
    ) {
      setFormError(`Production Entry number "${trimmedEntryNo}" already exists.`);
      return;
    }

    const chosenShift = data.shifts.find((s) => s.id === shiftId);
    const res = recordProductionEntry(
      {
        entryNumber:
          trimmedEntryNo || getNextProductionEntryNumber(data.productionEntries),
        companyId: selectedWO.companyId,
        plantId: selectedWO.plantId,
        workOrderId: selectedWO.id,
        workOrderNumber: selectedWO.workOrderNumber,
        productId: selectedWO.productId,
        productName: selectedWO.productName,
        shiftId,
        shiftName: chosenShift?.name ?? selectedWO.shiftName,
        operatorId: chosenOperator.id,
        operatorName: chosenOperator.name,
        entryDate,
        goodQty: numGood,
        rejectedQty: numRejected,
        producedQty: numProduced,
        remarks: remarks.trim() || 'Production batch logged.',
      },
      { approveOverrun: isAuthorizedOverrunApprover && approveOverrun }
    );

    if (!res.ok) {
      setFormError(res.error ?? 'Could not save production entry.');
      return;
    }

    const updatedGood = selectedWO.goodQty + numGood;
    const updatedPlanned = Math.max(selectedWO.plannedQty, updatedGood);
    const pct =
      updatedPlanned > 0 ? Math.min(100, Math.round((updatedGood / updatedPlanned) * 100)) : 0;

    setSuccessMsg(
      `Entry ${res.entry?.entryNumber} saved: ${numProduced} produced (${numGood} good, ${numRejected} rejected). ${selectedWO.workOrderNumber} progress is now ${pct}%.`
    );
    if (dateFilter && dateFilter !== entryDate) {
      setDateFilter('');
    }
    resetEntryForm();
    if (!isOperatorRole) {
      setFormOpen(false);
    }
  };

  const closeReviewModal = () => {
    setReviewingEntry(null);
    setReviewDecision('Reviewed');
    setReviewRemarks('');
  };

  const openReviewModal = (entry: ProductionEntry) => {
    setReviewingEntry(entry);
    setReviewDecision(entry.reviewStatus === 'Flagged' ? 'Flagged' : 'Reviewed');
    setReviewRemarks(entry.reviewRemarks ?? '');
  };

  const submitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingEntry || !currentUser || !canReviewEntries) return;
    reviewProductionEntry(reviewingEntry.id, {
      status: reviewDecision,
      reviewedBy: currentUser.name,
      reviewedDate: getLocalIsoDate(),
      reviewRemarks,
    });
    closeReviewModal();
  };

  const dateFilteredEntries = useMemo(
    () =>
      dateFilter
        ? scopedEntries.filter((pe) => pe.entryDate === dateFilter)
        : scopedEntries,
    [scopedEntries, dateFilter]
  );

  const uniqueWorkOrderOptions = useMemo(() => {
    const map = new Map<string, string>();
    scopedEntries.forEach((pe) => map.set(pe.workOrderId, pe.workOrderNumber));
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [scopedEntries]);

  const uniqueShiftOptions = useMemo(() => {
    const map = new Map<string, string>();
    scopedEntries.forEach((pe) => map.set(pe.shiftId, pe.shiftName));
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [scopedEntries]);

  const uniqueOperatorOptions = useMemo(() => {
    const map = new Map<string, string>();
    scopedEntries.forEach((pe) => map.set(pe.operatorId, pe.operatorName));
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [scopedEntries]);

  const columns: DataColumn<ProductionEntry>[] = [
    {
      key: 'entryNumber',
      header: 'Entry ID / Date',
      sortable: true,
      sortValue: (pe) => pe.createdAt || pe.entryDate,
      render: (pe) => {
        const timeStr = formatCreatedTime12h(pe.createdAt);
        return (
          <div>
            <div className="font-mono text-xs font-semibold text-slate-900">
              {pe.entryNumber}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {formatDateShort(pe.entryDate)}
              {timeStr ? ` · ${timeStr}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      key: 'workOrder',
      header: 'Work Order & Product',
      sortable: true,
      sortValue: (pe) => pe.workOrderNumber,
      render: (pe) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {pe.workOrderNumber}
          </div>
          <div className="text-xs text-slate-600">{pe.productName}</div>
        </div>
      ),
    },
    {
      key: 'shiftOperator',
      header: 'Shift & Operator',
      sortable: true,
      sortValue: (pe) => pe.operatorName,
      render: (pe) => (
        <div className="text-xs">
          <div className="font-medium text-slate-900">{pe.operatorName}</div>
          <div className="text-slate-500">{pe.shiftName}</div>
        </div>
      ),
    },
    {
      key: 'produced',
      header: 'Produced',
      align: 'right',
      sortable: true,
      sortValue: (pe) => pe.totalQty,
      render: (pe) => (
        <span className="tabular-nums font-semibold text-slate-900">
          {formatNumber(pe.totalQty)}
        </span>
      ),
    },
    {
      key: 'good',
      header: 'Good',
      align: 'right',
      sortable: true,
      sortValue: (pe) => pe.goodQty,
      render: (pe) => (
        <span className="tabular-nums font-semibold text-emerald-700">
          {formatNumber(pe.goodQty)}
        </span>
      ),
    },
    {
      key: 'rejected',
      header: 'Rejected',
      align: 'right',
      sortable: true,
      sortValue: (pe) => pe.rejectedQty,
      render: (pe) => (
        <span
          className={`tabular-nums ${
            pe.rejectedQty > 0 ? 'text-red-700 font-medium' : 'text-slate-500'
          }`}
        >
          {formatNumber(pe.rejectedQty)}
        </span>
      ),
    },
    {
      key: 'reviewStatus',
      header: 'Supervisor Review',
      sortable: true,
      sortValue: (pe) => pe.reviewStatus,
      render: (pe) => <StatusBadge status={pe.reviewStatus} />,
    },
  ];

  const accessLevel = currentUser
    ? getModuleAccess(currentUser.role, 'production-entries')
    : 'none';

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          accessLevel === 'full'
            ? 'Production · Output Logging & Supervisor Review'
            : 'Production · Entry History'
        }
        title="Production Entry"
        description="Log shift production quantities against active work orders, reconcile good and rejected units, and review submitted logs."
        actions={
          canRecordEntry ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                if (formOpen) {
                  setFormOpen(false);
                  resetEntryForm();
                } else {
                  resetEntryForm();
                  setFormOpen(true);
                }
              }}
            >
              {formOpen ? 'Hide Entry Form' : 'Record Production Entry'}
            </Button>
          ) : undefined
        }
      />

      {successMsg && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Entries Logged"
          value={scopedEntries.length}
          detail={`${formatNumber(
            scopedEntries.reduce((a, e) => a + e.totalQty, 0)
          )} total units produced`}
          icon={<History className="w-4 h-4" />}
        />
        <StatCard
          label="Total Good Output"
          value={formatNumber(scopedEntries.reduce((a, e) => a + e.goodQty, 0))}
          detail={`${formatNumber(
            scopedEntries.reduce((a, e) => a + e.rejectedQty, 0)
          )} rejected units across entries`}
          tone="positive"
          icon={<ClipboardCheck className="w-4 h-4" />}
        />
        <StatCard
          label="Pending Supervisor Review"
          value={scopedEntries.filter((e) => e.reviewStatus === 'Pending Review').length}
          detail={`${
            scopedEntries.filter((e) => e.reviewStatus === 'Reviewed').length
          } reviewed · ${
            scopedEntries.filter((e) => e.reviewStatus === 'Flagged').length
          } flagged`}
          tone={
            scopedEntries.some((e) => e.reviewStatus === 'Pending Review')
              ? 'warning'
              : 'positive'
          }
          icon={<ShieldAlert className="w-4 h-4" />}
        />
      </div>

      {/* Simple Operator-Friendly Production Entry Form */}
      {canRecordEntry && formOpen && (
        <Card
          title="Record Production Activity"
          subtitle="Select an active work order and enter Produced, Good, and Rejected quantities"
        >
          {activeWorkOrders.length === 0 ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                No active work orders (Ready for Production or In Progress) are currently
                assigned in this scope. Production entries must be linked to an active work
                order.
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmitEntry} noValidate autoComplete="off" className="space-y-4">
              {formError && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Production Entry ID
                  </label>
                  <input
                    value={entryNumber}
                    onChange={(e) => setEntryNumber(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Active Work Order *
                  </label>
                  <select
                    value={workOrderId}
                    onChange={(e) => handleWorkOrderSelect(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="">Select Active Work Order</option>
                    {activeWorkOrders.map((wo) => (
                      <option key={wo.id} value={wo.id}>
                        {wo.workOrderNumber} — {wo.productName} (Rem:{' '}
                        {Math.max(0, wo.plannedQty - wo.goodQty)} / {wo.plannedQty})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Product (Auto-linked)
                  </label>
                  <input
                    disabled
                    value={selectedWO?.productName ?? ''}
                    className="w-full h-10 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Shift *
                  </label>
                  <select
                    value={shiftId}
                    onChange={(e) => setShiftId(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="">Select Shift</option>
                    {companyShifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatTime12h(s.startTime)} –{' '}
                        {formatTime12h(s.endTime)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Operator *
                  </label>
                  {isOperatorRole && currentUser ? (
                    <input
                      disabled
                      value={`${currentUser.name} (${currentUser.employeeCode})`}
                      className="w-full h-10 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                    />
                  ) : (
                    <select
                      value={operatorId}
                      onChange={(e) => setOperatorId(e.target.value)}
                      className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                    >
                      <option value="">Select Operator</option>
                      {companyOperators.map((op) => (
                        <option key={op.id} value={op.id}>
                          {op.name} ({op.employeeCode})
                        </option>
                      ))}
                      {currentUser &&
                        !companyOperators.some((o) => o.id === currentUser.id) && (
                          <option value={currentUser.id}>{currentUser.name}</option>
                        )}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Production Date *
                  </label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Large Operator-Friendly Quantity Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Produced Quantity *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={producedQty}
                    onChange={(e) => {
                      setFormError(null);
                      const val = e.target.value;
                      setProducedQty(val);
                    }}
                    placeholder="e.g., 20"
                    className="w-full h-11 px-3 text-base font-semibold border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Good Quantity *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={goodQty}
                    onChange={(e) => {
                      setFormError(null);
                      setGoodQty(e.target.value);
                    }}
                    placeholder="e.g., 20"
                    className="w-full h-11 px-3 text-base font-semibold border border-slate-300 rounded-lg tabular-nums text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rejected Quantity *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rejectedQty}
                    onChange={(e) => {
                      setFormError(null);
                      setRejectedQty(e.target.value);
                    }}
                    className="w-full h-11 px-3 text-base font-semibold border border-slate-300 rounded-lg tabular-nums text-red-700"
                  />
                </div>
              </div>

              {/* Live Reconciliation Bar */}
              <div
                className={`p-3 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  hasNegative || !sumMatchesProduced
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div className="tabular-nums">
                  <span className="font-medium">Reconciliation:</span> Good (
                  {Number.isFinite(numGood) ? numGood : 0}) + Rejected (
                  {Number.isFinite(numRejected) ? numRejected : 0}) ={' '}
                  <strong>
                    {(Number.isFinite(numGood) ? numGood : 0) +
                      (Number.isFinite(numRejected) ? numRejected : 0)}
                  </strong>{' '}
                  vs. Produced{' '}
                  <strong>{Number.isFinite(numProduced) ? numProduced : 0}</strong>
                  {sumMatchesProduced ? ' (Matched)' : ' (Must equal Produced Quantity)'}
                </div>
                {!sumMatchesProduced && !hasNegative && (
                  <button
                    type="button"
                    onClick={() => {
                      const total = Math.max(
                        0,
                        (Number.isFinite(numGood) ? numGood : 0) +
                          (Number.isFinite(numRejected) ? numRejected : 0)
                      );
                      setProducedQty(String(total));
                      setFormError(null);
                    }}
                    className="px-2.5 py-1 bg-white border border-amber-300 rounded text-[11px] font-medium text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    Set Produced = Good + Rejected
                  </button>
                )}
              </div>

              {selectedWO &&
                Number.isFinite(numGood) &&
                numGood > 0 &&
                selectedWO.goodQty + numGood > selectedWO.plannedQty && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-2">
                    <div>
                      <strong>Planned Quantity Exceeded:</strong> Cumulative good output (
                      {formatNumber(selectedWO.goodQty + numGood)}) exceeds work order
                      planned quantity ({formatNumber(selectedWO.plannedQty)}).
                    </div>
                    {isAuthorizedOverrunApprover ? (
                      <label className="flex items-center gap-2 font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={approveOverrun}
                          onChange={(e) => setApproveOverrun(e.target.checked)}
                          className="rounded border-amber-400"
                        />
                        <span>
                          Approve Planned Quantity adjustment to{' '}
                          {formatNumber(selectedWO.goodQty + numGood)} units
                        </span>
                      </label>
                    ) : (
                      <div className="text-red-700">
                        Only an authorized Production Manager can approve a planned quantity
                        adjustment.
                      </div>
                    )}
                  </div>
                )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-9">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Remarks
                  </label>
                  <input
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Optional batch observations, defect notes, or handover comments..."
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <Button type="submit" variant="primary" size="md" className="w-full">
                    Submit Production Entry
                  </Button>
                </div>
              </div>
            </form>
          )}
        </Card>
      )}

      {/* Date filter bar + Production History Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Production History &amp; Review Log
          </h2>
          <div className="flex items-center gap-2">
            <label
              htmlFor="history-date-filter"
              className="text-xs font-medium text-slate-600"
            >
              Filter by Date:
            </label>
            <input
              id="history-date-filter"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs font-medium text-[#0F2744] hover:underline cursor-pointer"
              >
                All Dates
              </button>
            )}
          </div>
        </div>

        <DataTable
          rows={dateFilteredEntries}
          columns={columns}
          searchPlaceholder="Search entries by ID, work order, product, operator, or remarks..."
          searchPredicate={(pe, q) =>
            pe.entryNumber.toLowerCase().includes(q) ||
            pe.workOrderNumber.toLowerCase().includes(q) ||
            pe.productName.toLowerCase().includes(q) ||
            pe.operatorName.toLowerCase().includes(q) ||
            pe.shiftName.toLowerCase().includes(q) ||
            pe.remarks.toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'shiftId',
              label: 'Shift',
              options: uniqueShiftOptions,
              predicate: (pe, v) => pe.shiftId === v,
            },
            {
              key: 'operatorId',
              label: 'Operator',
              options: uniqueOperatorOptions,
              predicate: (pe, v) => pe.operatorId === v,
            },
            {
              key: 'workOrderId',
              label: 'Work Order',
              options: uniqueWorkOrderOptions,
              predicate: (pe, v) => pe.workOrderId === v,
            },
            {
              key: 'reviewStatus',
              label: 'Review Status',
              options: [
                { label: 'Pending Review', value: 'Pending Review' },
                { label: 'Reviewed', value: 'Reviewed' },
                { label: 'Flagged', value: 'Flagged' },
              ] satisfies Array<{ label: string; value: ProductionEntryReviewStatus }>,
              predicate: (pe, v) => pe.reviewStatus === v,
            },
          ]}
          onView={(pe) => setViewingEntry(pe)}
          renderExtraActions={
            canReviewEntries
              ? (pe) => (
                  <button
                    type="button"
                    onClick={() => openReviewModal(pe)}
                    className="px-2 py-1 text-[11px] font-medium text-[#0F2744] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                  >
                    {pe.reviewStatus === 'Pending Review' ? 'Review' : 'Update Review'}
                  </button>
                )
              : undefined
          }
          emptyTitle="No production entries found"
          emptyDescription="Adjust filters or record a new production entry above."
        />
      </div>

      {/* View Entry Detail Drawer */}
      <Drawer
        open={Boolean(viewingEntry)}
        onClose={() => setViewingEntry(null)}
        title={viewingEntry?.entryNumber ?? ''}
        subtitle={`${viewingEntry?.workOrderNumber ?? ''} · ${
          viewingEntry?.productName ?? ''
        }`}
        footer={
          canReviewEntries && viewingEntry ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                const target = viewingEntry;
                setViewingEntry(null);
                openReviewModal(target);
              }}
            >
              {viewingEntry.reviewStatus === 'Pending Review'
                ? 'Review Entry'
                : 'Update Review'}
            </Button>
          ) : undefined
        }
      >
        {viewingEntry && (
          <div className="space-y-5">
            <div className="space-y-1">
              <DetailRow label="Production Entry ID" value={viewingEntry.entryNumber} />
              <DetailRow label="Work Order" value={viewingEntry.workOrderNumber} />
              <DetailRow label="Product" value={viewingEntry.productName} />
              <DetailRow label="Shift" value={viewingEntry.shiftName} />
              <DetailRow label="Operator" value={viewingEntry.operatorName} />
              <DetailRow
                label="Production Date"
                value={
                  formatCreatedTime12h(viewingEntry.createdAt)
                    ? `${formatDateShort(viewingEntry.entryDate)} · ${formatCreatedTime12h(
                        viewingEntry.createdAt
                      )}`
                    : formatDateShort(viewingEntry.entryDate)
                }
              />
              <DetailRow
                label="Produced Quantity"
                value={formatNumber(viewingEntry.totalQty)}
              />
              <DetailRow
                label="Good Quantity"
                value={formatNumber(viewingEntry.goodQty)}
              />
              <DetailRow
                label="Rejected Quantity"
                value={formatNumber(viewingEntry.rejectedQty)}
              />
              <DetailRow
                label="Review Status"
                value={<StatusBadge status={viewingEntry.reviewStatus} />}
              />
              {viewingEntry.reviewedBy && (
                <DetailRow
                  label="Reviewed By"
                  value={`${viewingEntry.reviewedBy} (${formatDateShort(
                    viewingEntry.reviewedDate ?? ''
                  )})`}
                />
              )}
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">Operator Remarks</h3>
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                {viewingEntry.remarks || 'None'}
              </p>
            </div>

            {viewingEntry.reviewRemarks && (
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <h3 className="text-xs font-semibold text-slate-900">
                  Supervisor Review Notes
                </h3>
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {viewingEntry.reviewRemarks}
                </p>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Supervisor Review Modal */}
      <Modal
        open={Boolean(reviewingEntry)}
        onClose={closeReviewModal}
        title={`Review Production Entry · ${reviewingEntry?.entryNumber ?? ''}`}
        subtitle={`${reviewingEntry?.workOrderNumber ?? ''} · ${
          reviewingEntry?.operatorName ?? ''
        }`}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeReviewModal}>
              Cancel
            </Button>
            <Button type="submit" form="review-entry-form" variant="primary" size="sm">
              Save Review
            </Button>
          </>
        }
      >
        {reviewingEntry && (
          <form id="review-entry-form" onSubmit={submitReview} autoComplete="off" className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Product</span>
                <span className="font-medium text-slate-900">
                  {reviewingEntry.productName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Shift &amp; Date</span>
                <span className="font-medium text-slate-900">
                  {reviewingEntry.shiftName} · {formatDateShort(reviewingEntry.entryDate)}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-500">Quantities</span>
                <span className="font-semibold text-slate-900">
                  {reviewingEntry.totalQty} Produced ({reviewingEntry.goodQty} Good +{' '}
                  {reviewingEntry.rejectedQty} Rejected)
                </span>
              </div>
              <div className="pt-1 text-slate-600">
                Operator Remarks: {reviewingEntry.remarks || '—'}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Supervisor Decision
              </label>
              <select
                value={reviewDecision}
                onChange={(e) =>
                  setReviewDecision(e.target.value as 'Reviewed' | 'Flagged')
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Reviewed">Reviewed (Verified &amp; Approved)</option>
                <option value="Flagged">Flagged (Needs Follow-Up)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Review Remarks
              </label>
              <textarea
                rows={2}
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder="Verification comments or rejection cause notes..."
                className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
