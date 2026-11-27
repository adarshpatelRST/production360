import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Plus,
} from 'lucide-react';
import { getModuleAccess } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { PlanStatus, ProductionPlan } from '../../types';
import { formatDateShort, formatNumber, getLocalIsoDate } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface MaterialCheckRow {
  rawMaterialId: string;
  rawMaterialCode: string;
  rawMaterialName: string;
  unit: string;
  requiredQty: number;
  availableQty: number;
  shortageQty: number;
}

export const ProductionPlanningPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    scopedPlants,
    upsertProductionPlan,
    deleteProductionPlan,
  } = useAppState();

  const canManage = currentUser
    ? getModuleAccess(currentUser.role, 'production-planning') === 'full'
    : false;

  const [viewingPlan, setViewingPlan] = useState<ProductionPlan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<ProductionPlan | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<ProductionPlan | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const companyProducts = useMemo(
    () =>
      data.products.filter(
        (p) => p.companyId === selectedCompanyId && p.status === 'Active'
      ),
    [data.products, selectedCompanyId]
  );

  const activeCompany = data.companies.find((c) => c.id === selectedCompanyId);

  const getEmptyPlanForm = () => ({
    id: '',
    planNumber: '',
    planName: '',
    plantId: '',
    productId: '',
    plannedQty: '',
    startDate: getLocalIsoDate(),
    targetDate: '',
    priority: 'Medium' as ProductionPlan['priority'],
    status: 'Planned' as PlanStatus,
  });

  const [form, setForm] = useState(getEmptyPlanForm);

  const plans = useMemo(
    () =>
      data.productionPlans.filter(
        (p) =>
          p.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || p.plantId === selectedPlantId)
      ),
    [data.productionPlans, selectedCompanyId, selectedPlantId]
  );

  const plantMap = useMemo(() => {
    const map = new Map<string, string>();
    data.plants.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [data.plants]);

  // Evaluate BOM material requirements vs available inventory for a product, plant & qty
  const evaluateBomMaterials = (
    productId: string,
    plantId: string,
    plannedQty: number
  ): {
    hasBom: boolean;
    bomVersion: string;
    rows: MaterialCheckRow[];
    hasShortage: boolean;
  } => {
    const bom = data.boms.find((b) => b.productId === productId);
    if (!bom) {
      return { hasBom: false, bomVersion: 'No BOM', rows: [], hasShortage: false };
    }
    const rows: MaterialCheckRow[] = bom.items.map((item) => {
      const requiredQty =
        Math.ceil(item.qtyPerUnit * plannedQty * (1 + (item.wastagePct || 0) / 100) * 100) /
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
      const availableQty = companyMat?.availableQty ?? 0;
      const shortageQty = Math.max(0, Math.round((requiredQty - availableQty) * 100) / 100);
      return {
        rawMaterialId: item.rawMaterialId,
        rawMaterialCode: item.rawMaterialCode,
        rawMaterialName: item.rawMaterialName,
        unit: item.unit,
        requiredQty,
        availableQty,
        shortageQty,
      };
    });
    return {
      hasBom: true,
      bomVersion: bom.version,
      rows,
      hasShortage: rows.some((r) => r.shortageQty > 0),
    };
  };

  const liveModalBomCheck = useMemo(
    () =>
      evaluateBomMaterials(
        form.productId,
        form.plantId,
        Math.max(0, Number(form.plannedQty) || 0)
      ),
    [form.productId, form.plantId, form.plannedQty, data.boms, data.rawMaterials]
  );

  const closeModal = () => {
    setModalOpen(false);
    setEditingPlan(null);
    setErrors({});
    setForm(getEmptyPlanForm());
  };

  const openAdd = () => {
    setEditingPlan(null);
    setErrors({});
    setForm({
      ...getEmptyPlanForm(),
      id: `pln-${Date.now().toString().slice(-5)}`,
      planNumber: `PP-2026-${105 + plans.length}`,
      plantId: selectedPlantId !== 'all' ? selectedPlantId : '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: ProductionPlan) => {
    setEditingPlan(p);
    setErrors({});
    setForm({
      id: p.id,
      planNumber: p.planNumber,
      planName: p.planName,
      plantId: p.plantId,
      productId: p.productId,
      plannedQty: String(p.plannedQty),
      startDate: p.startDate,
      targetDate: p.targetDate,
      priority: p.priority,
      status: p.status,
    });
    setModalOpen(true);
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.planNumber.trim()) {
      errs.planNumber = 'Plan ID / Number is required.';
    } else {
      const normalized = form.planNumber.trim().toLowerCase();
      const dup = data.productionPlans.some(
        (p) =>
          p.companyId === selectedCompanyId &&
          p.planNumber.trim().toLowerCase() === normalized &&
          p.id !== editingPlan?.id
      );
      if (dup) errs.planNumber = 'Plan ID / Number already exists in this company.';
    }
    if (!form.planName.trim()) errs.planName = 'Plan Name is required.';
    if (!form.plantId) errs.plantId = 'Plant selection is required.';
    if (!form.productId) errs.productId = 'Product selection is required.';

    const qty = Number(form.plannedQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      errs.plannedQty = 'Planned Quantity must be greater than zero.';
    }

    if (!form.startDate) errs.startDate = 'Start Date is required.';
    if (!form.targetDate) {
      errs.targetDate = 'End Date is required.';
    } else if (form.startDate && form.targetDate < form.startDate) {
      errs.targetDate = 'End Date cannot be earlier than Start Date.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const savePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !validateForm()) return;

    const product = data.products.find((p) => p.id === form.productId);
    const qty = Number(form.plannedQty);
    const bomEval = evaluateBomMaterials(form.productId, form.plantId, qty);

    upsertProductionPlan({
      id: editingPlan?.id ?? form.id,
      companyId: selectedCompanyId,
      plantId: form.plantId,
      planNumber: form.planNumber.trim().toUpperCase(),
      planName: form.planName.trim(),
      productId: form.productId,
      productName: product?.name ?? 'Product',
      bomVersion: bomEval.bomVersion,
      plannedQty: qty,
      producedQty: editingPlan?.producedQty ?? 0,
      startDate: form.startDate,
      targetDate: form.targetDate,
      priority: form.priority,
      materialStatus: bomEval.hasShortage ? 'Shortage Detected' : 'Ready',
      status: form.status,
    });
    closeModal();
  };

  const columns: DataColumn<ProductionPlan>[] = [
    {
      key: 'planNumber',
      header: 'Plan ID / Name',
      sortable: true,
      sortValue: (p) => p.planNumber,
      render: (p) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {p.planNumber}
          </div>
          <div className="text-xs text-slate-700">{p.planName}</div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product & Plant',
      sortable: true,
      sortValue: (p) => p.productName,
      render: (p) => (
        <div>
          <div className="font-medium text-slate-900">{p.productName}</div>
          <div className="text-xs text-slate-500">
            {plantMap.get(p.plantId) ?? p.plantId} · BOM {p.bomVersion}
          </div>
        </div>
      ),
    },
    {
      key: 'plannedQty',
      header: 'Planned / Produced',
      align: 'right',
      sortable: true,
      sortValue: (p) => p.plannedQty,
      render: (p) => {
        const pct =
          p.plannedQty > 0
            ? Math.min(100, Math.round((p.producedQty / p.plannedQty) * 100))
            : 0;
        return (
          <div className="text-right">
            <div className="tabular-nums text-xs font-medium text-slate-900">
              {formatNumber(p.producedQty)} / {formatNumber(p.plannedQty)}
            </div>
            <div className="text-[11px] tabular-nums text-slate-500">{pct}% done</div>
          </div>
        );
      },
    },
    {
      key: 'dates',
      header: 'Schedule',
      sortable: true,
      sortValue: (p) => p.startDate,
      render: (p) => (
        <div className="text-xs tabular-nums text-slate-700 whitespace-nowrap">
          <div>{formatDateShort(p.startDate)}</div>
          <div className="text-slate-500">to {formatDateShort(p.targetDate)}</div>
        </div>
      ),
    },
    {
      key: 'materialStatus',
      header: 'Material Availability',
      sortable: true,
      sortValue: (p) => p.materialStatus,
      render: (p) => <StatusBadge status={p.materialStatus} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (p) => p.status,
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  const viewingEval = viewingPlan
    ? evaluateBomMaterials(
        viewingPlan.productId,
        viewingPlan.plantId,
        viewingPlan.plannedQty
      )
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          canManage
            ? 'Production · BOM Material Readiness & Scheduling'
            : 'Production · Schedule Overview'
        }
        title="Production Planning"
        description="Plan manufacturing runs by plant and product, check BOM material requirements against available stock, detect shortages, and launch work orders."
        actions={
          canManage ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openAdd}
            >
              Create Plan
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Active Production Plans"
          value={plans.length}
          detail={`${plans.filter((p) => p.status === 'In Progress').length} in progress · ${
            plans.filter((p) => p.status === 'Planned').length
          } planned`}
          icon={<CalendarRange className="w-4 h-4" />}
        />
        <StatCard
          label="Material Shortages"
          value={plans.filter((p) => p.materialStatus === 'Shortage Detected').length}
          detail="Plans flagged from BOM vs. inventory check"
          tone={
            plans.some((p) => p.materialStatus === 'Shortage Detected')
              ? 'warning'
              : 'positive'
          }
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <StatCard
          label="Completed Plans"
          value={plans.filter((p) => p.status === 'Completed').length}
          detail="Target production achieved"
          tone="positive"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      <DataTable
        rows={plans}
        columns={columns}
        searchPlaceholder="Search plans by ID, name, product, or plant..."
        searchPredicate={(p, q) =>
          p.planNumber.toLowerCase().includes(q) ||
          p.planName.toLowerCase().includes(q) ||
          p.productName.toLowerCase().includes(q) ||
          (plantMap.get(p.plantId) ?? '').toLowerCase().includes(q)
        }
        filters={[
          {
            key: 'materialStatus',
            label: 'Material Availability',
            options: [
              { label: 'Ready', value: 'Ready' },
              { label: 'Shortage Detected', value: 'Shortage Detected' },
            ],
            predicate: (p, v) => p.materialStatus === v,
          },
          {
            key: 'status',
            label: 'Status',
            options: [
              { label: 'Draft', value: 'Draft' },
              { label: 'Planned', value: 'Planned' },
              { label: 'In Progress', value: 'In Progress' },
              { label: 'At Risk', value: 'At Risk' },
              { label: 'Completed', value: 'Completed' },
            ],
            predicate: (p, v) => p.status === v,
          },
        ]}
        onView={(p) => setViewingPlan(p)}
        onEdit={canManage ? openEdit : undefined}
        onDelete={canManage ? (p) => setDeletingPlan(p) : undefined}
        renderExtraActions={
          canManage
            ? (p) => (
                <button
                  type="button"
                  onClick={() => navigate(`/work-orders?planId=${p.id}`)}
                  title="Create Work Order from this plan"
                  className="px-2 py-1 text-[11px] font-medium text-[#0F2744] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer inline-flex items-center gap-1"
                >
                  <ClipboardList className="w-3 h-3" />
                  <span>Create WO</span>
                </button>
              )
            : undefined
        }
      />

      {/* View Production Plan Drawer */}
      <Drawer
        open={Boolean(viewingPlan)}
        onClose={() => setViewingPlan(null)}
        title={`${viewingPlan?.planNumber ?? ''} · ${viewingPlan?.planName ?? ''}`}
        subtitle={viewingPlan?.productName}
        footer={
          canManage && viewingPlan ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewingPlan;
                  setViewingPlan(null);
                  openEdit(target);
                }}
              >
                Edit / Update Status
              </Button>
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                onClick={() => {
                  const id = viewingPlan.id;
                  setViewingPlan(null);
                  navigate(`/work-orders?planId=${id}`);
                }}
              >
                Create Work Order
              </Button>
            </div>
          ) : undefined
        }
      >
        {viewingPlan && (
          <div className="space-y-6">
            <div className="space-y-1">
              <DetailRow label="Plan ID" value={`${viewingPlan.planNumber} (${viewingPlan.id})`} />
              <DetailRow label="Plan Name" value={viewingPlan.planName} />
              <DetailRow label="Company" value={activeCompany?.name ?? viewingPlan.companyId} />
              <DetailRow
                label="Plant"
                value={plantMap.get(viewingPlan.plantId) ?? viewingPlan.plantId}
              />
              <DetailRow label="Product" value={viewingPlan.productName} />
              <DetailRow label="BOM Version" value={viewingPlan.bomVersion} />
              <DetailRow
                label="Planned Quantity"
                value={formatNumber(viewingPlan.plannedQty)}
              />
              <DetailRow
                label="Produced Quantity"
                value={formatNumber(viewingPlan.producedQty)}
              />
              <DetailRow
                label="Start Date"
                value={formatDateShort(viewingPlan.startDate)}
              />
              <DetailRow
                label="End Date"
                value={formatDateShort(viewingPlan.targetDate)}
              />
              <DetailRow
                label="Material Availability"
                value={<StatusBadge status={viewingPlan.materialStatus} />}
              />
              <DetailRow
                label="Plan Status"
                value={<StatusBadge status={viewingPlan.status} />}
              />
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                BOM Material Requirements &amp; Shortage Check
              </h3>
              {viewingEval && viewingEval.hasBom ? (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Raw Material</th>
                        <th className="px-3 py-2 text-right">Required</th>
                        <th className="px-3 py-2 text-right">Available</th>
                        <th className="px-3 py-2 text-right">Shortage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {viewingEval.rows.map((row) => (
                        <tr key={row.rawMaterialId}>
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-900">
                              {row.rawMaterialName}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {row.rawMaterialCode}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatNumber(row.requiredQty)} {row.unit}
                          </td>
                          <td
                            className={`px-3 py-2 text-right tabular-nums font-medium ${
                              row.shortageQty > 0 ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {formatNumber(row.availableQty)} {row.unit}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {row.shortageQty > 0 ? (
                              <span className="font-semibold text-red-700">
                                {formatNumber(row.shortageQty)} {row.unit}
                              </span>
                            ) : (
                              <span className="text-emerald-700">None</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No Bill of Materials is configured for this product yet.
                </p>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Create / Edit Production Plan Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={
          editingPlan
            ? `Edit Production Plan · ${editingPlan.planNumber}`
            : 'Create Production Plan'
        }
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" form="plan-form" variant="primary" size="sm">
              {editingPlan ? 'Save Changes' : 'Create Plan'}
            </Button>
          </>
        }
      >
        <form id="plan-form" onSubmit={savePlan} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plan ID / Number *
              </label>
              <input
                value={form.planNumber}
                onChange={(e) => setForm({ ...form, planNumber: e.target.value })}
                placeholder="PP-2026-105"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg font-mono"
              />
              {errors.planNumber && (
                <p className="text-[11px] text-red-600 mt-1">{errors.planNumber}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plan Name *
              </label>
              <input
                value={form.planName}
                onChange={(e) => setForm({ ...form, planName: e.target.value })}
                placeholder="e.g., December Induction Motor Batch"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.planName && (
                <p className="text-[11px] text-red-600 mt-1">{errors.planName}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company
              </label>
              <input
                disabled
                value={activeCompany?.name ?? ''}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
              />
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
              {errors.plantId && (
                <p className="text-[11px] text-red-600 mt-1">{errors.plantId}</p>
              )}
            </div>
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
              {errors.productId && (
                <p className="text-[11px] text-red-600 mt-1">{errors.productId}</p>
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
              {errors.plannedQty && (
                <p className="text-[11px] text-red-600 mt-1">{errors.plannedQty}</p>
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
              {errors.startDate && (
                <p className="text-[11px] text-red-600 mt-1">{errors.startDate}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Date *
              </label>
              <input
                type="date"
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.targetDate && (
                <p className="text-[11px] text-red-600 mt-1">{errors.targetDate}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as ProductionPlan['priority'],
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
                Plan Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as PlanStatus })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Draft">Draft</option>
                <option value="Planned">Planned</option>
                <option value="In Progress">In Progress</option>
                <option value="At Risk">At Risk</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          {/* Live BOM Material Availability Preview */}
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                Live BOM Material Availability Check ({liveModalBomCheck.bomVersion})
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
                      <th className="px-2.5 py-1.5 text-right">Shortage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {liveModalBomCheck.rows.map((r) => (
                      <tr key={r.rawMaterialId}>
                        <td className="px-2.5 py-1.5 font-medium text-slate-800">
                          {r.rawMaterialName}
                        </td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums">
                          {formatNumber(r.requiredQty)} {r.unit}
                        </td>
                        <td
                          className={`px-2.5 py-1.5 text-right tabular-nums ${
                            r.shortageQty > 0 ? 'text-red-700 font-medium' : 'text-emerald-700'
                          }`}
                        >
                          {formatNumber(r.availableQty)} {r.unit}
                        </td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums">
                          {r.shortageQty > 0 ? (
                            <span className="text-red-700 font-semibold">
                              -{formatNumber(r.shortageQty)} {r.unit}
                            </span>
                          ) : (
                            <span className="text-emerald-700">OK</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Selected product has no configured BOM yet.
              </p>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingPlan)}
        onClose={() => setDeletingPlan(null)}
        onConfirm={() => deletingPlan && deleteProductionPlan(deletingPlan.id)}
        title="Delete Production Plan?"
        description={`Remove plan "${deletingPlan?.planNumber}" (${deletingPlan?.planName})?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
