import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  History,
  Plus,
} from 'lucide-react';
import { getModuleAccess } from '../../config/roles';
import {
  sortProductionEntriesNewestFirst,
  useAppState,
} from '../../context/AppStateContext';
import { ProductionEntry, UserRole, WorkOrder, WorkOrderStatus } from '../../types';
import {
  formatCreatedTime12h,
  formatDateShort,
  formatNumber,
  getLocalIsoDate,
} from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

const ALL_WORK_ORDER_STATUSES: WorkOrderStatus[] = [
  'Draft',
  'Pending Approval',
  'Approved',
  'Ready for Production',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
];

export const WorkOrdersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    scopedPlants,
    upsertWorkOrder,
    deleteWorkOrder,
    recordProductionEntry,
  } = useAppState();

  const accessLevel = currentUser
    ? getModuleAccess(currentUser.role, 'work-orders')
    : 'none';
  // Production Managers ('full') and Supervisors ('limited') can create & manage work orders
  const canManageWO = accessLevel === 'full' || accessLevel === 'limited';
  const canDeleteWO = accessLevel === 'full';
  // Only Production Manager / Super Admin can authorize overrun adjustments beyond planned qty
  const isAuthorizedOverrunApprover =
    currentUser?.role === UserRole.PRODUCTION_MANAGER ||
    currentUser?.role === UserRole.SUPER_ADMIN;
  const canLogOutput =
    currentUser?.role === UserRole.OPERATOR ||
    currentUser?.role === UserRole.SUPERVISOR ||
    currentUser?.role === UserRole.PRODUCTION_MANAGER;

  const [activeTab, setActiveTab] = useState<'orders' | 'history'>('orders');
  const [viewingWO, setViewingWO] = useState<WorkOrder | null>(null);
  const [deletingWO, setDeletingWO] = useState<WorkOrder | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWO, setEditingWO] = useState<WorkOrder | null>(null);
  const [woErrors, setWoErrors] = useState<Record<string, string>>({});

  const getEmptyEntryForm = () => ({
    producedQty: '',
    goodQty: '',
    rejectedQty: '0',
    remarks: '',
  });

  // Production Entry Modal state
  const [entryModalWO, setEntryModalWO] = useState<WorkOrder | null>(null);
  const [entryError, setEntryError] = useState<string | null>(null);
  const [approveOverrun, setApproveOverrun] = useState(false);
  const [entryForm, setEntryForm] = useState(getEmptyEntryForm);

  const companyPlans = useMemo(
    () => data.productionPlans.filter((p) => p.companyId === selectedCompanyId),
    [data.productionPlans, selectedCompanyId]
  );
  const companyProducts = useMemo(
    () => data.products.filter((p) => p.companyId === selectedCompanyId),
    [data.products, selectedCompanyId]
  );
  const companyShifts = useMemo(
    () => data.shifts.filter((s) => s.companyId === selectedCompanyId),
    [data.shifts, selectedCompanyId]
  );
  const supervisors = useMemo(
    () =>
      data.users.filter(
        (u) =>
          u.companyId === selectedCompanyId &&
          u.role === UserRole.SUPERVISOR &&
          u.status === 'Active'
      ),
    [data.users, selectedCompanyId]
  );

  const plantNameMap = useMemo(() => {
    const map = new Map<string, string>();
    data.plants.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [data.plants]);

  const getEmptyWorkOrderForm = () => ({
    id: '',
    workOrderNumber: '',
    planId: '',
    plantId: '',
    productId: '',
    plannedQty: '',
    startDate: getLocalIsoDate(),
    dueDate: '',
    priority: 'Medium' as WorkOrder['priority'],
    supervisorId: '',
    shiftId: '',
    status: 'Draft' as WorkOrderStatus,
    notes: '',
  });

  const [form, setForm] = useState(getEmptyWorkOrderForm);

  const workOrders = useMemo(
    () =>
      data.workOrders.filter((w) => {
        if (w.companyId !== selectedCompanyId) return false;
        if (selectedPlantId !== 'all' && w.plantId !== selectedPlantId) return false;
        if (currentUser?.role === UserRole.OPERATOR) {
          const linkedShift = data.shifts.find((s) => s.id === w.shiftId);
          return (
            w.assignedOperatorIds.includes(currentUser.id) ||
            Boolean(linkedShift?.assignedOperatorIds.includes(currentUser.id))
          );
        }
        return true;
      }),
    [data.workOrders, data.shifts, selectedCompanyId, selectedPlantId, currentUser]
  );

  const productionHistory = useMemo(
    () =>
      sortProductionEntriesNewestFirst(
        data.productionEntries.filter((pe) => {
          if (pe.companyId !== selectedCompanyId) return false;
          if (currentUser?.role === UserRole.OPERATOR) {
            return pe.operatorId === currentUser.id;
          }
          if (selectedPlantId !== 'all' && pe.plantId !== selectedPlantId) return false;
          return true;
        })
      ),
    [data.productionEntries, selectedCompanyId, selectedPlantId, currentUser]
  );

  // Check BOM material availability for a given product, plant, and remaining qty
  const checkBomReadiness = (productId: string, plantId: string, targetQty: number) => {
    const bom = data.boms.find((b) => b.productId === productId);
    if (!bom) {
      return {
        hasBom: false,
        hasShortage: false,
        items: [] as Array<{
          rawMaterialId: string;
          rawMaterialName: string;
          rawMaterialCode: string;
          unit: string;
          required: number;
          available: number;
          shortage: number;
        }>,
      };
    }
    const items = bom.items.map((item) => {
      const required =
        Math.ceil(item.qtyPerUnit * targetQty * (1 + (item.wastagePct || 0) / 100) * 100) /
        100;
      const plantMat = data.rawMaterials.find(
        (rm) => rm.id === item.rawMaterialId && rm.plantId === plantId
      );
      const companyMat =
        plantMat ??
        data.rawMaterials.find(
          (rm) =>
            rm.companyId === selectedCompanyId &&
            (rm.id === item.rawMaterialId || rm.code === item.rawMaterialCode)
        );
      const available = companyMat?.availableQty ?? 0;
      const shortage = Math.max(0, Math.round((required - available) * 100) / 100);
      return {
        rawMaterialId: item.rawMaterialId,
        rawMaterialName: item.rawMaterialName,
        rawMaterialCode: item.rawMaterialCode,
        unit: item.unit,
        required,
        available,
        shortage,
      };
    });
    return {
      hasBom: true,
      hasShortage: items.some((i) => i.shortage > 0),
      items,
    };
  };

  const closeWorkOrderModal = () => {
    setModalOpen(false);
    setEditingWO(null);
    setWoErrors({});
    setForm(getEmptyWorkOrderForm());
  };

  const closeEntryModal = () => {
    setEntryModalWO(null);
    setEntryError(null);
    setApproveOverrun(false);
    setEntryForm(getEmptyEntryForm());
  };

  const openAdd = (preselectedPlanId?: string) => {
    const chosenPlan = preselectedPlanId
      ? companyPlans.find((p) => p.id === preselectedPlanId)
      : undefined;

    setEditingWO(null);
    setWoErrors({});

    if (chosenPlan) {
      const matchingSup =
        supervisors.find((s) => s.plantId === chosenPlan.plantId) ?? supervisors[0];
      const matchingShift =
        companyShifts.find((s) => s.plantId === chosenPlan.plantId) ?? companyShifts[0];
      setForm({
        id: `wo-${Date.now().toString().slice(-5)}`,
        workOrderNumber: `WO-${2606 + data.workOrders.length}`,
        planId: chosenPlan.id,
        plantId: chosenPlan.plantId,
        productId: chosenPlan.productId,
        plannedQty: String(Math.max(1, chosenPlan.plannedQty - chosenPlan.producedQty)),
        startDate: chosenPlan.startDate,
        dueDate: chosenPlan.targetDate,
        priority: chosenPlan.priority,
        supervisorId: matchingSup?.id ?? '',
        shiftId: matchingShift?.id ?? '',
        status: 'Draft',
        notes: '',
      });
    } else {
      setForm({
        ...getEmptyWorkOrderForm(),
        id: `wo-${Date.now().toString().slice(-5)}`,
        workOrderNumber: `WO-${2606 + data.workOrders.length}`,
        plantId: selectedPlantId !== 'all' ? selectedPlantId : '',
      });
    }
    setModalOpen(true);
  };

  // Support deep link from Production Planning: /work-orders?planId=...
  useEffect(() => {
    const planIdParam = searchParams.get('planId');
    if (planIdParam && canManageWO && companyPlans.some((p) => p.id === planIdParam)) {
      openAdd(planIdParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, canManageWO, companyPlans]);

  const openEdit = (wo: WorkOrder) => {
    setEditingWO(wo);
    setWoErrors({});
    setForm({
      id: wo.id,
      workOrderNumber: wo.workOrderNumber,
      planId: wo.planId,
      plantId: wo.plantId,
      productId: wo.productId,
      plannedQty: String(wo.plannedQty),
      startDate: wo.startDate,
      dueDate: wo.dueDate,
      priority: wo.priority,
      supervisorId: wo.supervisorId,
      shiftId: wo.shiftId,
      status: wo.status,
      notes: wo.notes ?? '',
    });
    setModalOpen(true);
  };

  const handlePlanChange = (nextPlanId: string) => {
    const plan = companyPlans.find((p) => p.id === nextPlanId);
    if (!plan) {
      setForm((prev) => ({ ...prev, planId: nextPlanId }));
      return;
    }
    const matchingSup =
      supervisors.find((s) => s.plantId === plan.plantId) ?? supervisors[0];
    const matchingShift =
      companyShifts.find((s) => s.plantId === plan.plantId) ?? companyShifts[0];
    setForm((prev) => ({
      ...prev,
      planId: plan.id,
      plantId: plan.plantId,
      productId: plan.productId,
      plannedQty: String(Math.max(1, plan.plannedQty - plan.producedQty)),
      startDate: plan.startDate,
      dueDate: plan.targetDate,
      priority: plan.priority,
      supervisorId: matchingSup?.id ?? prev.supervisorId,
      shiftId: matchingShift?.id ?? prev.shiftId,
    }));
  };

  const liveModalBomCheck = useMemo(() => {
    const qty = Math.max(0, Number(form.plannedQty) || 0);
    const remainingToProduce = editingWO
      ? Math.max(0, qty - editingWO.goodQty)
      : qty;
    return checkBomReadiness(form.productId, form.plantId, remainingToProduce);
  }, [form.productId, form.plantId, form.plannedQty, editingWO, data.boms, data.rawMaterials]);

  const validateWorkOrderForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.workOrderNumber.trim()) {
      errs.workOrderNumber = 'Work Order ID / Number is required.';
    } else {
      const normalized = form.workOrderNumber.trim().toLowerCase();
      const dup = data.workOrders.some(
        (w) =>
          w.companyId === selectedCompanyId &&
          w.workOrderNumber.trim().toLowerCase() === normalized &&
          w.id !== editingWO?.id
      );
      if (dup) {
        errs.workOrderNumber = 'Work Order number already exists in this company.';
      }
    }
    if (!form.planId) {
      errs.planId = 'Production Plan link is required.';
    }
    if (!form.productId) {
      errs.productId = 'Work orders must be linked to a product.';
    }
    if (!form.plantId) {
      errs.plantId = 'Work orders must be linked to a plant.';
    }
    if (!form.supervisorId) {
      errs.supervisorId = 'Assigned Supervisor is required.';
    }
    const qty = Number(form.plannedQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      errs.plannedQty = 'Planned Quantity must be greater than zero.';
    } else if (editingWO && qty < editingWO.goodQty) {
      errs.plannedQty = `Planned Quantity cannot be less than already produced units (${editingWO.goodQty}).`;
    }
    if (!form.startDate) errs.startDate = 'Start Date is required.';
    if (!form.dueDate) {
      errs.dueDate = 'Due Date is required.';
    } else if (form.startDate && form.dueDate < form.startDate) {
      errs.dueDate = 'Due Date cannot be earlier than Start Date.';
    }

    // Rule: Material availability must be checked before production starts
    if (
      (form.status === 'Ready for Production' || form.status === 'In Progress') &&
      liveModalBomCheck.hasShortage
    ) {
      const shortNames = liveModalBomCheck.items
        .filter((i) => i.shortage > 0)
        .map((i) => `${i.rawMaterialCode} (short ${i.shortage} ${i.unit})`)
        .join(', ');
      errs.status = `Material availability check failed before starting production: ${shortNames}. Keep in Draft / Approved / On Hold or replenish stock first.`;
    }

    setWoErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveWorkOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageWO || !validateWorkOrderForm()) return;

    const plan = companyPlans.find((p) => p.id === form.planId);
    const product = companyProducts.find((p) => p.id === form.productId);
    const supervisor = data.users.find((s) => s.id === form.supervisorId);
    const shift = companyShifts.find((s) => s.id === form.shiftId);
    const plantOperatorIds = data.users
      .filter(
        (u) =>
          u.companyId === selectedCompanyId &&
          u.plantId === form.plantId &&
          u.role === UserRole.OPERATOR &&
          u.status === 'Active'
      )
      .map((u) => u.id);
    const resolvedOperatorIds =
      shift && shift.assignedOperatorIds.length > 0
        ? [...shift.assignedOperatorIds]
        : editingWO?.assignedOperatorIds && editingWO.assignedOperatorIds.length > 0
        ? editingWO.assignedOperatorIds
        : plantOperatorIds;

    upsertWorkOrder({
      id: editingWO?.id ?? form.id,
      companyId: selectedCompanyId,
      plantId: form.plantId,
      workOrderNumber: form.workOrderNumber.trim().toUpperCase(),
      planId: form.planId,
      planNumber: plan?.planNumber ?? editingWO?.planNumber ?? 'UNLINKED',
      productId: form.productId,
      productName: product?.name ?? 'Product',
      plannedQty: Number(form.plannedQty),
      goodQty: editingWO?.goodQty ?? 0,
      rejectedQty: editingWO?.rejectedQty ?? 0,
      startDate: form.startDate,
      dueDate: form.dueDate,
      priority: form.priority,
      supervisorId: form.supervisorId,
      supervisorName: supervisor?.name ?? 'Supervisor',
      shiftId: form.shiftId,
      shiftName: shift?.name ?? 'Unassigned Shift',
      assignedOperatorIds: resolvedOperatorIds,
      qualityStatus: editingWO?.qualityStatus ?? 'Pending Inspection',
      status: form.status,
      notes: form.notes.trim(),
    });
    closeWorkOrderModal();
  };

  const submitProductionEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryModalWO || !currentUser) return;

    const cleanProduced = Number(entryForm.producedQty);
    const cleanGood = Number(entryForm.goodQty);
    const cleanRejected = Number(entryForm.rejectedQty);

    if (
      entryForm.producedQty.trim() === '' ||
      entryForm.goodQty.trim() === '' ||
      entryForm.rejectedQty.trim() === '' ||
      !Number.isFinite(cleanProduced) ||
      !Number.isFinite(cleanGood) ||
      !Number.isFinite(cleanRejected) ||
      cleanProduced < 0 ||
      cleanGood < 0 ||
      cleanRejected < 0
    ) {
      setEntryError('Quantities cannot be negative.');
      return;
    }
    if (cleanProduced <= 0) {
      setEntryError('Produced Quantity must be greater than zero.');
      return;
    }
    if (cleanGood + cleanRejected !== cleanProduced) {
      setEntryError(
        `Good Quantity (${cleanGood}) + Rejected Quantity (${cleanRejected}) must equal Produced Quantity (${cleanProduced}).`
      );
      return;
    }

    const willExceed = entryModalWO.goodQty + cleanGood > entryModalWO.plannedQty;

    if (willExceed && !isAuthorizedOverrunApprover) {
      setEntryError(
        `Produced quantity (${entryModalWO.goodQty + cleanGood}) cannot exceed planned quantity (${entryModalWO.plannedQty}) unless an authorized Production Manager approves an adjustment.`
      );
      return;
    }

    if (willExceed && isAuthorizedOverrunApprover && !approveOverrun) {
      setEntryError(
        'This entry exceeds Planned Quantity. Check the Planned Quantity Adjustment approval box below to authorize.'
      );
      return;
    }

    const res = recordProductionEntry(
      {
        companyId: entryModalWO.companyId,
        plantId: entryModalWO.plantId,
        workOrderId: entryModalWO.id,
        workOrderNumber: entryModalWO.workOrderNumber,
        productId: entryModalWO.productId,
        productName: entryModalWO.productName,
        shiftId: entryModalWO.shiftId,
        shiftName: entryModalWO.shiftName,
        operatorId: currentUser.id,
        operatorName: currentUser.name,
        entryDate: getLocalIsoDate(),
        producedQty: cleanProduced,
        goodQty: cleanGood,
        rejectedQty: cleanRejected,
        remarks: entryForm.remarks.trim() || 'Shift production entry logged.',
      },
      { approveOverrun: isAuthorizedOverrunApprover && approveOverrun }
    );

    if (!res.ok) {
      setEntryError(res.error ?? 'Failed to record production entry.');
      return;
    }

    closeEntryModal();
  };

  const columns: DataColumn<WorkOrder>[] = [
    {
      key: 'number',
      header: 'Work Order / Plan',
      sortable: true,
      sortValue: (w) => w.workOrderNumber,
      render: (w) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {w.workOrderNumber}
          </div>
          <div className="text-[11px] text-slate-500">{w.planNumber}</div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product & Plant',
      sortable: true,
      sortValue: (w) => w.productName,
      render: (w) => (
        <div>
          <div className="font-medium text-slate-900">{w.productName}</div>
          <div className="text-xs text-slate-500">
            {plantNameMap.get(w.plantId) ?? w.plantId} · {w.supervisorName}
          </div>
        </div>
      ),
    },
    {
      key: 'quantities',
      header: 'Planned / Produced / Rem.',
      align: 'right',
      sortable: true,
      sortValue: (w) => w.plannedQty,
      render: (w) => {
        const remaining = Math.max(0, w.plannedQty - w.goodQty);
        return (
          <div className="text-right tabular-nums text-xs">
            <div className="font-semibold text-slate-900">
              {formatNumber(w.goodQty)} / {formatNumber(w.plannedQty)}
            </div>
            <div className="text-slate-500">{formatNumber(remaining)} remaining</div>
          </div>
        );
      },
    },
    {
      key: 'progress',
      header: 'Progress',
      sortable: true,
      sortValue: (w) => (w.plannedQty > 0 ? (w.goodQty / w.plannedQty) * 100 : 0),
      render: (w) => {
        const pct =
          w.plannedQty > 0
            ? Math.min(100, Math.round((w.goodQty / w.plannedQty) * 100))
            : 0;
        return (
          <div className="w-28">
            <div className="flex items-center justify-between text-[11px] tabular-nums mb-1">
              <span className="font-semibold text-slate-800">{pct}%</span>
              {w.rejectedQty > 0 && (
                <span className="text-red-600">{w.rejectedQty} rej</span>
              )}
            </div>
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  pct >= 100 ? 'bg-emerald-600' : 'bg-[#0F2744]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'dates',
      header: 'Start / Due Date',
      sortable: true,
      sortValue: (w) => w.dueDate,
      render: (w) => (
        <div className="text-xs tabular-nums text-slate-700 whitespace-nowrap">
          <div>{formatDateShort(w.startDate)}</div>
          <div className="text-slate-500">Due {formatDateShort(w.dueDate)}</div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      sortValue: (w) => w.priority,
      render: (w) => <StatusBadge status={w.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (w) => w.status,
      render: (w) => <StatusBadge status={w.status} />,
    },
  ];

  const historyColumns: DataColumn<ProductionEntry>[] = [
    {
      key: 'entryDate',
      header: 'Entry ID / Date',
      sortable: true,
      sortValue: (e) => e.createdAt || e.entryDate,
      render: (e) => {
        const timeStr = formatCreatedTime12h(e.createdAt);
        return (
          <div>
            <div className="font-mono text-xs font-semibold text-slate-900">
              {e.entryNumber}
            </div>
            <div className="text-xs tabular-nums text-slate-500">
              {formatDateShort(e.entryDate)}
              {timeStr ? ` · ${timeStr}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      key: 'wo',
      header: 'Work Order & Product',
      sortable: true,
      sortValue: (e) => e.workOrderNumber,
      render: (e) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {e.workOrderNumber}
          </div>
          <div className="text-xs text-slate-600">{e.productName}</div>
        </div>
      ),
    },
    {
      key: 'shift',
      header: 'Shift & Operator',
      render: (e) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{e.operatorName}</div>
          <div className="text-slate-500">{e.shiftName}</div>
        </div>
      ),
    },
    {
      key: 'totalQty',
      header: 'Produced',
      align: 'right',
      sortable: true,
      sortValue: (e) => e.totalQty,
      render: (e) => (
        <span className="tabular-nums font-medium text-slate-900">
          {formatNumber(e.totalQty)}
        </span>
      ),
    },
    {
      key: 'goodQty',
      header: 'Good Qty',
      align: 'right',
      sortable: true,
      sortValue: (e) => e.goodQty,
      render: (e) => (
        <span className="tabular-nums font-semibold text-emerald-700">
          {formatNumber(e.goodQty)}
        </span>
      ),
    },
    {
      key: 'rejectedQty',
      header: 'Rejected Qty',
      align: 'right',
      render: (e) => (
        <span
          className={`tabular-nums ${
            e.rejectedQty > 0 ? 'text-red-700 font-medium' : 'text-slate-500'
          }`}
        >
          {formatNumber(e.rejectedQty)}
        </span>
      ),
    },
    {
      key: 'reviewStatus',
      header: 'Review',
      render: (e) => <StatusBadge status={e.reviewStatus} />,
    },
  ];

  const viewingWOEntries = viewingWO
    ? sortProductionEntriesNewestFirst(
        data.productionEntries.filter((pe) => pe.workOrderId === viewingWO.id)
      )
    : [];
  const viewingWOBomCheck = viewingWO
    ? checkBomReadiness(
        viewingWO.productId,
        viewingWO.plantId,
        Math.max(0, viewingWO.plannedQty - viewingWO.goodQty)
      )
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        metaText="Production · Work Order Execution & Progress"
        title="Work Order Management"
        description="Create work orders from production plans, verify BOM material availability, assign supervisors, and track output progress."
        actions={
          canManageWO ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => openAdd()}
            >
              New Work Order
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Work Orders"
          value={workOrders.length}
          detail={`${workOrders.filter((w) => w.status === 'Pending Approval' || w.status === 'Draft').length} awaiting approval`}
          icon={<ClipboardList className="w-4 h-4" />}
        />
        <StatCard
          label="In Progress"
          value={workOrders.filter((w) => w.status === 'In Progress').length}
          detail={`${workOrders.filter((w) => w.status === 'Ready for Production').length} ready to start`}
          tone="positive"
        />
        <StatCard
          label="On Hold"
          value={workOrders.filter((w) => w.status === 'On Hold').length}
          detail="Blocked or awaiting material"
          tone="warning"
        />
        <StatCard
          label="Completed"
          value={workOrders.filter((w) => w.status === 'Completed').length}
          detail={`${productionHistory.length} production entries logged`}
          tone="positive"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      {/* Segmented Tabs: Work Orders vs Production History */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'orders'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Work Orders ({workOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Production History ({productionHistory.length})</span>
        </button>
      </div>

      {activeTab === 'orders' ? (
        <DataTable
          rows={workOrders}
          columns={columns}
          searchPlaceholder="Search work orders by number, plan, product, plant, or supervisor..."
          searchPredicate={(w, q) =>
            w.workOrderNumber.toLowerCase().includes(q) ||
            w.planNumber.toLowerCase().includes(q) ||
            w.productName.toLowerCase().includes(q) ||
            w.supervisorName.toLowerCase().includes(q) ||
            (plantNameMap.get(w.plantId) ?? '').toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'priority',
              label: 'Priority',
              options: [
                { label: 'High', value: 'High' },
                { label: 'Medium', value: 'Medium' },
                { label: 'Low', value: 'Low' },
              ],
              predicate: (w, v) => w.priority === v,
            },
            {
              key: 'status',
              label: 'Status',
              options: ALL_WORK_ORDER_STATUSES.map((s) => ({ label: s, value: s })),
              predicate: (w, v) => w.status === v,
            },
          ]}
          onView={(w) => setViewingWO(w)}
          onEdit={canManageWO ? openEdit : undefined}
          onDelete={canDeleteWO ? (w) => setDeletingWO(w) : undefined}
          renderExtraActions={
            canLogOutput
              ? (w) =>
                  w.status === 'In Progress' || w.status === 'Ready for Production' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEntryError(null);
                        setApproveOverrun(false);
                        setEntryForm(getEmptyEntryForm());
                        setEntryModalWO(w);
                      }}
                      className="px-2 py-1 text-[11px] font-medium text-[#0F2744] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      Log Output
                    </button>
                  ) : null
              : undefined
          }
        />
      ) : (
        <DataTable
          rows={productionHistory}
          columns={historyColumns}
          searchPlaceholder="Search production entries by work order, product, operator, or remarks..."
          searchPredicate={(pe, q) =>
            pe.entryNumber.toLowerCase().includes(q) ||
            pe.workOrderNumber.toLowerCase().includes(q) ||
            pe.productName.toLowerCase().includes(q) ||
            pe.operatorName.toLowerCase().includes(q) ||
            pe.remarks.toLowerCase().includes(q)
          }
          emptyTitle="No production entries recorded"
          emptyDescription="Production outputs logged against work orders will appear here."
        />
      )}

      {/* View Work Order Drawer */}
      <Drawer
        open={Boolean(viewingWO)}
        onClose={() => setViewingWO(null)}
        title={viewingWO?.workOrderNumber ?? ''}
        subtitle={viewingWO?.productName}
        footer={
          viewingWO ? (
            <div className="flex flex-wrap items-center gap-2">
              {canManageWO && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = viewingWO;
                    setViewingWO(null);
                    openEdit(target);
                  }}
                >
                  Edit / Update Status
                </Button>
              )}
              {canLogOutput &&
                (viewingWO.status === 'In Progress' ||
                  viewingWO.status === 'Ready for Production') && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const target = viewingWO;
                      setViewingWO(null);
                      setEntryError(null);
                      setApproveOverrun(false);
                      setEntryForm(getEmptyEntryForm());
                      setEntryModalWO(target);
                    }}
                  >
                    Record Production Entry
                  </Button>
                )}
            </div>
          ) : undefined
        }
      >
        {viewingWO && (
          <div className="space-y-6">
            {/* Progress Percentage Indicator */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Completion Progress</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {viewingWO.plannedQty > 0
                    ? Math.min(
                        100,
                        Math.round((viewingWO.goodQty / viewingWO.plannedQty) * 100)
                      )
                    : 0}
                  % ({formatNumber(viewingWO.goodQty)} /{' '}
                  {formatNumber(viewingWO.plannedQty)})
                </span>
              </div>
              <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0F2744] rounded-full"
                  style={{
                    width: `${
                      viewingWO.plannedQty > 0
                        ? Math.min(
                            100,
                            Math.round((viewingWO.goodQty / viewingWO.plannedQty) * 100)
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <DetailRow
                label="Work Order ID"
                value={`${viewingWO.workOrderNumber} (${viewingWO.id})`}
              />
              <DetailRow label="Production Plan" value={viewingWO.planNumber} />
              <DetailRow label="Product" value={viewingWO.productName} />
              <DetailRow
                label="Plant"
                value={plantNameMap.get(viewingWO.plantId) ?? viewingWO.plantId}
              />
              <DetailRow label="Assigned Supervisor" value={viewingWO.supervisorName} />
              <DetailRow label="Shift" value={viewingWO.shiftName} />
              <DetailRow
                label="Planned Quantity"
                value={formatNumber(viewingWO.plannedQty)}
              />
              <DetailRow
                label="Produced Quantity"
                value={formatNumber(viewingWO.goodQty)}
              />
              <DetailRow
                label="Rejected Quantity"
                value={formatNumber(viewingWO.rejectedQty)}
              />
              <DetailRow
                label="Remaining Quantity"
                value={formatNumber(Math.max(0, viewingWO.plannedQty - viewingWO.goodQty))}
              />
              <DetailRow
                label="Start Date"
                value={formatDateShort(viewingWO.startDate)}
              />
              <DetailRow
                label="Due Date"
                value={formatDateShort(viewingWO.dueDate)}
              />
              <DetailRow
                label="Priority"
                value={<StatusBadge status={viewingWO.priority} />}
              />
              <DetailRow
                label="Status"
                value={<StatusBadge status={viewingWO.status} />}
              />
            </div>

            {viewingWO.delayReason && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Delay Note: {viewingWO.delayReason}
              </div>
            )}

            {/* Material Availability Check */}
            {viewingWOBomCheck && viewingWOBomCheck.hasBom && (
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Material Availability Check (for Remaining{' '}
                    {formatNumber(Math.max(0, viewingWO.plannedQty - viewingWO.goodQty))}{' '}
                    units)
                  </h3>
                  <StatusBadge
                    status={
                      viewingWOBomCheck.hasShortage ? 'Shortage Detected' : 'Ready'
                    }
                  />
                </div>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-2.5 py-1.5">Material</th>
                        <th className="px-2.5 py-1.5 text-right">Required</th>
                        <th className="px-2.5 py-1.5 text-right">Available</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {viewingWOBomCheck.items.map((item) => (
                        <tr key={item.rawMaterialId}>
                          <td className="px-2.5 py-1.5 text-slate-800">
                            {item.rawMaterialName}
                          </td>
                          <td className="px-2.5 py-1.5 text-right tabular-nums">
                            {formatNumber(item.required)} {item.unit}
                          </td>
                          <td
                            className={`px-2.5 py-1.5 text-right tabular-nums font-medium ${
                              item.shortage > 0 ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {formatNumber(item.available)} {item.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Production Entry History */}
            <div className="border-t border-slate-200 pt-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Production Entry History ({viewingWOEntries.length})
              </h3>
              {viewingWOEntries.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No production entries logged for this work order yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {viewingWOEntries.map((pe) => (
                    <li
                      key={pe.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-medium text-slate-900">
                          {pe.operatorName} · {pe.shiftName}
                        </div>
                        <div className="text-slate-500">
                          {formatDateShort(pe.entryDate)}
                          {formatCreatedTime12h(pe.createdAt)
                            ? ` · ${formatCreatedTime12h(pe.createdAt)}`
                            : ''}{' '}
                          · {pe.remarks}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold text-emerald-700">
                          +{formatNumber(pe.goodQty)} good
                        </div>
                        {pe.rejectedQty > 0 && (
                          <div className="text-red-600">{pe.rejectedQty} rejected</div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Work Order Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={closeWorkOrderModal}
        title={
          editingWO
            ? `Edit Work Order · ${editingWO.workOrderNumber}`
            : 'Create Work Order from Production Plan'
        }
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeWorkOrderModal}>
              Cancel
            </Button>
            <Button type="submit" form="wo-form" variant="primary" size="sm">
              {editingWO ? 'Save Changes' : 'Create Work Order'}
            </Button>
          </>
        }
      >
        <form id="wo-form" onSubmit={saveWorkOrder} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Work Order ID *
              </label>
              <input
                value={form.workOrderNumber}
                onChange={(e) =>
                  setForm({ ...form, workOrderNumber: e.target.value })
                }
                placeholder="WO-IND-2606"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg font-mono"
              />
              {woErrors.workOrderNumber && (
                <p className="text-[11px] text-red-600 mt-1">
                  {woErrors.workOrderNumber}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as WorkOrder['priority'],
                  })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Work Order Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as WorkOrderStatus })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                {ALL_WORK_ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {woErrors.status && (
            <div className="flex items-start gap-2 p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{woErrors.status}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Production Plan *
            </label>
            <select
              value={form.planId}
              onChange={(e) => handlePlanChange(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            >
              <option value="">Select Production Plan</option>
              {companyPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.planNumber} — {p.planName} ({p.productName} · Plan Qty:{' '}
                  {p.plannedQty})
                </option>
              ))}
            </select>
            {woErrors.planId && (
              <p className="text-[11px] text-red-600 mt-1">{woErrors.planId}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Product *
              </label>
              <select
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Product</option>
                {companyProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
              {woErrors.productId && (
                <p className="text-[11px] text-red-600 mt-1">{woErrors.productId}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plant *
              </label>
              <select
                value={form.plantId}
                onChange={(e) => setForm({ ...form, plantId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Plant</option>
                {scopedPlants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
              {woErrors.plantId && (
                <p className="text-[11px] text-red-600 mt-1">{woErrors.plantId}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Planned Quantity *
              </label>
              <input
                type="number"
                min={1}
                value={form.plannedQty}
                onChange={(e) => setForm({ ...form, plannedQty: e.target.value })}
                placeholder="e.g., 100"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
              {woErrors.plannedQty && (
                <p className="text-[11px] text-red-600 mt-1">{woErrors.plannedQty}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {woErrors.startDate && (
                <p className="text-[11px] text-red-600 mt-1">{woErrors.startDate}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Due Date *
              </label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {woErrors.dueDate && (
                <p className="text-[11px] text-red-600 mt-1">{woErrors.dueDate}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Supervisor *
              </label>
              <select
                value={form.supervisorId}
                onChange={(e) => setForm({ ...form, supervisorId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Supervisor</option>
                {supervisors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {woErrors.supervisorId && (
                <p className="text-[11px] text-red-600 mt-1">
                  {woErrors.supervisorId}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Shift
              </label>
              <select
                value={form.shiftId}
                onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Shift</option>
                {companyShifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Material Availability Check before Production Starts */}
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                Pre-Production Material Availability Check
              </span>
              <StatusBadge
                status={
                  liveModalBomCheck.hasShortage ? 'Shortage Detected' : 'Ready'
                }
              />
            </div>
            {liveModalBomCheck.hasBom ? (
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Material</th>
                      <th className="px-2.5 py-1.5 text-right">Required</th>
                      <th className="px-2.5 py-1.5 text-right">Available</th>
                      <th className="px-2.5 py-1.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {liveModalBomCheck.items.map((item) => (
                      <tr key={item.rawMaterialId}>
                        <td className="px-2.5 py-1.5 font-medium text-slate-800">
                          {item.rawMaterialName}
                        </td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums">
                          {formatNumber(item.required)} {item.unit}
                        </td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums">
                          {formatNumber(item.available)} {item.unit}
                        </td>
                        <td className="px-2.5 py-1.5 text-right">
                          {item.shortage > 0 ? (
                            <span className="text-red-700 font-semibold tabular-nums">
                              Short {formatNumber(item.shortage)} {item.unit}
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Ready</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No BOM defined for this product; stock check skipped.
              </p>
            )}
          </div>
        </form>
      </Modal>

      {/* Operator / Supervisor / Manager Production Entry Modal */}
      <Modal
        open={Boolean(entryModalWO)}
        onClose={closeEntryModal}
        title={`Record Output · ${entryModalWO?.workOrderNumber ?? ''}`}
        subtitle={`${entryModalWO?.productName ?? ''} · Remaining: ${
          entryModalWO
            ? formatNumber(Math.max(0, entryModalWO.plannedQty - entryModalWO.goodQty))
            : 0
        }`}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeEntryModal}>
              Cancel
            </Button>
            <Button type="submit" form="entry-form" variant="primary" size="sm">
              Submit Entry
            </Button>
          </>
        }
      >
        <form id="entry-form" onSubmit={submitProductionEntry} autoComplete="off" className="space-y-4">
          {entryError && (
            <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {entryError}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Produced Qty *
              </label>
              <input
                type="number"
                min={0}
                required
                value={entryForm.producedQty}
                onChange={(e) => {
                  setEntryError(null);
                  setEntryForm({ ...entryForm, producedQty: e.target.value });
                }}
                placeholder="e.g., 15"
                className="w-full h-10 px-3 text-sm font-semibold border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Good Qty *
              </label>
              <input
                type="number"
                min={0}
                required
                value={entryForm.goodQty}
                onChange={(e) => {
                  setEntryError(null);
                  setEntryForm({ ...entryForm, goodQty: e.target.value });
                }}
                placeholder="e.g., 15"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rejected Qty *
              </label>
              <input
                type="number"
                min={0}
                required
                value={entryForm.rejectedQty}
                onChange={(e) => {
                  setEntryError(null);
                  setEntryForm({ ...entryForm, rejectedQty: e.target.value });
                }}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          {entryModalWO &&
            entryModalWO.goodQty + (Number(entryForm.goodQty) || 0) >
              entryModalWO.plannedQty && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-2">
                <div>
                  <strong>Planned Quantity Overrun:</strong> Cumulative produced quantity (
                  {formatNumber(
                    entryModalWO.goodQty + (Number(entryForm.goodQty) || 0)
                  )}
                  ) exceeds planned quantity ({formatNumber(entryModalWO.plannedQty)}).
                </div>
                {isAuthorizedOverrunApprover ? (
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={approveOverrun}
                      onChange={(e) => {
                        setEntryError(null);
                        setApproveOverrun(e.target.checked);
                      }}
                      className="rounded border-amber-400"
                    />
                    <span>
                      Approve Planned Quantity adjustment to{' '}
                      {formatNumber(
                        entryModalWO.goodQty + (Number(entryForm.goodQty) || 0)
                      )}{' '}
                      units
                    </span>
                  </label>
                ) : (
                  <div className="text-red-700">
                    An authorized Production Manager must approve this adjustment before
                    recording overrun output.
                  </div>
                )}
              </div>
            )}

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs flex items-center justify-between">
            <span className="text-slate-600">
              Good + Rejected vs. Produced ({Number(entryForm.producedQty) || 0})
            </span>
            <span
              className={`font-semibold tabular-nums ${
                (Number(entryForm.goodQty) || 0) + (Number(entryForm.rejectedQty) || 0) ===
                (Number(entryForm.producedQty) || 0)
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              {formatNumber(
                (Number(entryForm.goodQty) || 0) + (Number(entryForm.rejectedQty) || 0)
              )}{' '}
              / {formatNumber(Number(entryForm.producedQty) || 0)} units
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Remarks</label>
            <textarea
              rows={2}
              value={entryForm.remarks}
              onChange={(e) => setEntryForm({ ...entryForm, remarks: e.target.value })}
              placeholder="Optional shift execution notes or defect observations..."
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingWO)}
        onClose={() => setDeletingWO(null)}
        onConfirm={() => deletingWO && deleteWorkOrder(deletingWO.id)}
        title="Delete Work Order?"
        description={`Remove work order "${deletingWO?.workOrderNumber}"?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
