import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  GitPullRequest,
  History,
  Plus,
  Power,
  PowerOff,
  SlidersHorizontal,
} from 'lucide-react';
import { getModuleAccess } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { RawMaterial, StockMovement, UserRole } from '../../types';
import {
  formatDateShort,
  formatINR,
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

const MATERIAL_CATEGORIES = [
  'Conductors',
  'Castings',
  'Bearings',
  'Fasteners',
  'Precision Sub-Assembly',
  'Sheet Metal',
  'Surface Coating',
  'Gear Blanks',
  'Shafts',
];

const MATERIAL_UNITS = ['kg', 'Nos', 'Set', 'Units', 'Meters', 'Litres'];

function getStockStatusLabel(material: RawMaterial): 'Out of Stock' | 'Low Stock' | 'Sufficient' {
  if (material.availableQty <= 0) return 'Out of Stock';
  if (material.availableQty < material.reorderLevel) return 'Low Stock';
  return 'Sufficient';
}

export const InventoryPage: React.FC = () => {
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    scopedPlants,
    upsertRawMaterial,
    deleteRawMaterial,
    recordStockTransaction,
  } = useAppState();

  const navigate = useNavigate();
  const canManageFull = Boolean(
    currentUser &&
      (currentUser.role === UserRole.STORE_PROCUREMENT_MANAGER ||
        currentUser.role === UserRole.SUPER_ADMIN) &&
      getModuleAccess(currentUser.role, 'inventory') === 'full'
  );
  const isPlantManager = currentUser?.role === UserRole.PRODUCTION_MANAGER;
  const canRaiseMaterialRequest =
    currentUser?.role === UserRole.PRODUCTION_MANAGER ||
    currentUser?.role === UserRole.SUPERVISOR ||
    currentUser?.role === UserRole.OPERATOR ||
    currentUser?.role === UserRole.STORE_PROCUREMENT_MANAGER;

  const [activeTab, setActiveTab] = useState<
    'inventory' | 'materials' | 'bom-demand' | 'movements'
  >('inventory');
  const [lowStockOnlyFilter, setLowStockOnlyFilter] = useState(false);

  const [viewingMaterial, setViewingMaterial] = useState<RawMaterial | null>(null);
  const [deletingMaterial, setDeletingMaterial] = useState<RawMaterial | null>(null);
  const [statusToggleMaterial, setStatusToggleMaterial] = useState<{
    material: RawMaterial;
    nextStatus: RawMaterial['status'];
  } | null>(null);

  const getEmptyMaterialForm = () => ({
    id: '',
    code: '',
    name: '',
    category: '',
    baseUnit: '',
    reorderLevel: '',
    unitCostInr: '',
    primarySupplierId: '',
    warehouseLocation: '',
    plantId: '',
    availableQty: '0',
    status: 'Active' as RawMaterial['status'],
  });

  const getEmptyTxForm = () => ({
    type: 'Receipt' as 'Receipt' | 'Issue' | 'Adjustment',
    materialId: '',
    quantity: '',
    adjustmentDirection: 'Increase' as 'Increase' | 'Decrease',
    referenceNumber: '',
    movementDate: getLocalIsoDate(),
    remarks: '',
  });

  // Raw Material Master Modal
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<RawMaterial | null>(null);
  const [materialErrors, setMaterialErrors] = useState<Record<string, string>>({});
  const [materialForm, setMaterialForm] = useState(getEmptyMaterialForm);

  // Stock Transaction Modal (Receive / Issue / Adjust)
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);
  const [txForm, setTxForm] = useState(getEmptyTxForm);

  const companySuppliers = useMemo(
    () => data.suppliers.filter((s) => s.companyId === selectedCompanyId),
    [data.suppliers, selectedCompanyId]
  );

  const materials = useMemo(
    () =>
      data.rawMaterials.filter(
        (m) =>
          m.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || m.plantId === selectedPlantId)
      ),
    [data.rawMaterials, selectedCompanyId, selectedPlantId]
  );

  const activeInventoryRows = useMemo(() => {
    const base = materials.filter((m) => m.status === 'Active');
    return lowStockOnlyFilter
      ? base.filter((m) => m.availableQty < m.reorderLevel)
      : base;
  }, [materials, lowStockOnlyFilter]);

  const movements = useMemo(
    () =>
      data.stockMovements.filter(
        (sm) =>
          sm.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || sm.plantId === selectedPlantId)
      ),
    [data.stockMovements, selectedCompanyId, selectedPlantId]
  );

  const plantNameMap = useMemo(() => {
    const map = new Map<string, string>();
    data.plants.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [data.plants]);

  const supplierNameMap = useMemo(() => {
    const map = new Map<string, string>();
    data.suppliers.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [data.suppliers]);

  // --- Raw Material Master Handlers ---
  const closeMaterialModal = () => {
    setMaterialModalOpen(false);
    setEditingMaterial(null);
    setMaterialErrors({});
    setMaterialForm(getEmptyMaterialForm());
  };

  const openAddMaterial = () => {
    if (!canManageFull) return;
    const defaultPlantId = selectedPlantId !== 'all' ? selectedPlantId : '';

    setEditingMaterial(null);
    setMaterialErrors({});
    setMaterialForm({
      ...getEmptyMaterialForm(),
      id: `rm-${Date.now().toString().slice(-5)}`,
      code: `RM-${100 + materials.length + 1}`,
      plantId: defaultPlantId,
    });
    setMaterialModalOpen(true);
  };

  const openEditMaterial = (m: RawMaterial) => {
    if (!canManageFull) return;
    setEditingMaterial(m);
    setMaterialErrors({});
    setMaterialForm({
      id: m.id,
      code: m.code,
      name: m.name,
      category: m.category,
      baseUnit: m.baseUnit,
      reorderLevel: String(m.reorderLevel),
      unitCostInr: String(m.unitCostInr),
      primarySupplierId: m.primarySupplierId,
      warehouseLocation: m.warehouseLocation,
      plantId: m.plantId,
      availableQty: String(m.availableQty),
      status: m.status,
    });
    setMaterialModalOpen(true);
  };

  const validateMaterialForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!materialForm.code.trim()) {
      errs.code = 'Material Code is required.';
    } else {
      const dup = data.rawMaterials.some(
        (m) =>
          m.companyId === selectedCompanyId &&
          m.plantId === materialForm.plantId &&
          m.code.trim().toLowerCase() === materialForm.code.trim().toLowerCase() &&
          m.id !== editingMaterial?.id
      );
      if (dup) errs.code = 'Material Code already exists in this plant.';
    }
    if (!materialForm.name.trim()) errs.name = 'Material Name is required.';
    if (!materialForm.category.trim()) errs.category = 'Category is required.';
    if (!materialForm.baseUnit.trim()) errs.baseUnit = 'Unit of Measurement is required.';
    if (!materialForm.plantId) errs.plantId = 'Plant assignment is required.';
    if (!materialForm.primarySupplierId) {
      errs.primarySupplierId = 'Preferred Supplier is required.';
    }

    const minStock = Number(materialForm.reorderLevel);
    if (
      materialForm.reorderLevel.trim() === '' ||
      !Number.isFinite(minStock) ||
      minStock < 0
    ) {
      errs.reorderLevel = 'Minimum stock level must be 0 or greater.';
    }

    const avail = Number(materialForm.availableQty);
    if (
      materialForm.availableQty.trim() === '' ||
      !Number.isFinite(avail) ||
      avail < 0
    ) {
      errs.availableQty = 'Available stock must not be negative.';
    }

    setMaterialErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageFull || !validateMaterialForm()) return;

    const res = upsertRawMaterial({
      id: editingMaterial?.id ?? materialForm.id,
      companyId: selectedCompanyId,
      plantId: materialForm.plantId,
      code: materialForm.code.trim().toUpperCase(),
      name: materialForm.name.trim(),
      category: materialForm.category.trim(),
      baseUnit: materialForm.baseUnit.trim(),
      reorderLevel: Number(materialForm.reorderLevel),
      unitCostInr: Math.max(0, Number(materialForm.unitCostInr) || 0),
      primarySupplierId: materialForm.primarySupplierId,
      warehouseLocation: materialForm.warehouseLocation.trim() || 'Main Store',
      availableQty: Number(materialForm.availableQty),
      reservedQty: editingMaterial?.reservedQty ?? 0,
      issuedQty: editingMaterial?.issuedQty ?? 0,
      consumedQty: editingMaterial?.consumedQty ?? 0,
      returnedQty: editingMaterial?.returnedQty ?? 0,
      damagedQty: editingMaterial?.damagedQty ?? 0,
      qualityHoldQty: editingMaterial?.qualityHoldQty ?? 0,
      status: materialForm.status,
    });
    if (!res.ok) {
      setMaterialErrors({ code: res.error ?? 'Unauthorized inventory action.' });
      return;
    }
    closeMaterialModal();
  };

  const handleConfirmMaterialStatus = () => {
    if (!statusToggleMaterial || !canManageFull) return;
    upsertRawMaterial({
      ...statusToggleMaterial.material,
      status: statusToggleMaterial.nextStatus,
    });
  };

  // --- Stock Transaction Handlers (Receive / Issue / Adjust) ---
  const closeTxModal = () => {
    setTxModalOpen(false);
    setTxError(null);
    setTxForm(getEmptyTxForm());
  };

  const openTxModal = (
    type: 'Receipt' | 'Issue' | 'Adjustment',
    materialId?: string
  ) => {
    if (!canManageFull) return;
    const refPrefix =
      type === 'Receipt' ? 'GRN-26-' : type === 'Issue' ? 'WO-ISS-' : 'ADJ-26-';
    setTxError(null);
    setTxForm({
      ...getEmptyTxForm(),
      type,
      materialId: materialId ?? '',
      referenceNumber: `${refPrefix}${Math.floor(100 + Math.random() * 900)}`,
    });
    setTxModalOpen(true);
  };

  const submitTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageFull) return;

    if (!txForm.materialId) {
      setTxError('Please select a raw material.');
      return;
    }

    const qty = Number(txForm.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setTxError('Quantity must be greater than zero.');
      return;
    }

    if (!txForm.referenceNumber.trim()) {
      setTxError('Reference number is required for stock movement audit.');
      return;
    }

    const result = recordStockTransaction({
      materialId: txForm.materialId,
      type: txForm.type,
      quantity: qty,
      adjustmentDirection:
        txForm.type === 'Adjustment' ? txForm.adjustmentDirection : undefined,
      referenceNumber: txForm.referenceNumber,
      performedBy: currentUser?.name ?? 'Store Manager',
      movementDate: txForm.movementDate,
      remarks: txForm.remarks,
    });

    if (!result.ok) {
      setTxError(result.error ?? 'Unable to record stock transaction.');
      return;
    }

    closeTxModal();
  };

  const selectedTxMaterial = materials.find((m) => m.id === txForm.materialId);

  // --- Table Columns ---
  const inventoryColumns: DataColumn<RawMaterial>[] = [
    {
      key: 'material',
      header: 'Material',
      sortable: true,
      sortValue: (m) => m.name,
      render: (m) => (
        <div>
          <div className="font-medium text-slate-900">{m.name}</div>
          <div className="font-mono text-[11px] text-slate-500">
            {m.code} · {m.category}
          </div>
        </div>
      ),
    },
    {
      key: 'plant',
      header: 'Plant',
      sortable: true,
      sortValue: (m) => plantNameMap.get(m.plantId) ?? m.plantId,
      render: (m) => (
        <div className="text-xs">
          <div className="text-slate-800">{plantNameMap.get(m.plantId) ?? m.plantId}</div>
          <div className="text-slate-500">{m.warehouseLocation}</div>
        </div>
      ),
    },
    {
      key: 'available',
      header: 'Available Qty',
      align: 'right',
      sortable: true,
      sortValue: (m) => m.availableQty,
      render: (m) => (
        <span
          className={`tabular-nums font-semibold ${
            m.availableQty < m.reorderLevel ? 'text-red-700' : 'text-slate-900'
          }`}
        >
          {formatNumber(m.availableQty)}
        </span>
      ),
    },
    {
      key: 'reserved',
      header: 'Reserved Qty',
      align: 'right',
      sortable: true,
      sortValue: (m) => m.reservedQty,
      render: (m) => (
        <span className="tabular-nums text-slate-700">{formatNumber(m.reservedQty)}</span>
      ),
    },
    {
      key: 'minStock',
      header: 'Minimum Stock',
      align: 'right',
      sortable: true,
      sortValue: (m) => m.reorderLevel,
      render: (m) => (
        <span className="tabular-nums text-slate-600">{formatNumber(m.reorderLevel)}</span>
      ),
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (m) => <span className="text-xs text-slate-700">{m.baseUnit}</span>,
    },
    {
      key: 'stockStatus',
      header: 'Stock Status',
      sortable: true,
      sortValue: (m) => getStockStatusLabel(m),
      render: (m) => <StatusBadge status={getStockStatusLabel(m)} />,
    },
  ];

  const materialMasterColumns: DataColumn<RawMaterial>[] = [
    {
      key: 'code',
      header: 'Material ID / Code',
      sortable: true,
      sortValue: (m) => m.code,
      render: (m) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{m.code}</div>
          <div className="font-mono text-[11px] text-slate-500">{m.id}</div>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Material Name & Category',
      sortable: true,
      sortValue: (m) => m.name,
      render: (m) => (
        <div>
          <div className="font-medium text-slate-900">{m.name}</div>
          <div className="text-xs text-slate-500">{m.category}</div>
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (m) => <span className="text-xs text-slate-700">{m.baseUnit}</span>,
    },
    {
      key: 'minStock',
      header: 'Min. Stock Level',
      align: 'right',
      sortable: true,
      sortValue: (m) => m.reorderLevel,
      render: (m) => (
        <span className="tabular-nums text-slate-800">
          {formatNumber(m.reorderLevel)} {m.baseUnit}
        </span>
      ),
    },
    {
      key: 'supplier',
      header: 'Preferred Supplier',
      render: (m) => (
        <span className="text-xs text-slate-700">
          {supplierNameMap.get(m.primarySupplierId) ?? '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (m) => m.status,
      render: (m) => <StatusBadge status={m.status} />,
    },
  ];

  const movementColumns: DataColumn<StockMovement>[] = [
    {
      key: 'movementNumber',
      header: 'Movement No.',
      sortable: true,
      sortValue: (sm) => sm.movementNumber,
      render: (sm) => (
        <span className="font-mono text-xs font-semibold text-slate-900">
          {sm.movementNumber}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      sortable: true,
      sortValue: (sm) => sm.movementDate,
      render: (sm) => (
        <span className="text-xs tabular-nums text-slate-600">
          {formatDateShort(sm.movementDate)}
        </span>
      ),
    },
    {
      key: 'material',
      header: 'Material',
      sortable: true,
      sortValue: (sm) => sm.rawMaterialName,
      render: (sm) => (
        <div>
          <div className="font-medium text-slate-900">{sm.rawMaterialName}</div>
          <div className="font-mono text-[11px] text-slate-500">
            {sm.rawMaterialCode} · {plantNameMap.get(sm.plantId) ?? sm.plantId}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      sortable: true,
      sortValue: (sm) => sm.movementType,
      render: (sm) => <StatusBadge status={sm.movementType} />,
    },
    {
      key: 'qty',
      header: 'Quantity',
      align: 'right',
      sortable: true,
      sortValue: (sm) => sm.quantity,
      render: (sm) => {
        const prefix =
          sm.movementType === 'Receipt' ||
          sm.movementType === 'Return' ||
          (sm.movementType === 'Adjustment' && sm.adjustmentDirection !== 'Decrease')
            ? '+'
            : sm.movementType === 'Issue' ||
              (sm.movementType === 'Adjustment' && sm.adjustmentDirection === 'Decrease')
            ? '-'
            : '';
        return (
          <span className="tabular-nums font-semibold text-slate-900">
            {prefix}
            {formatNumber(sm.quantity)} {sm.unit}
          </span>
        );
      },
    },
    {
      key: 'reference',
      header: 'Reference & Remarks',
      render: (sm) => (
        <div className="text-xs">
          <div className="font-mono text-slate-800">{sm.referenceNumber}</div>
          {sm.remarks && <div className="text-slate-500">{sm.remarks}</div>}
        </div>
      ),
    },
    {
      key: 'performedBy',
      header: 'Handled By',
      render: (sm) => <span className="text-xs text-slate-700">{sm.performedBy}</span>,
    },
  ];

  const bomDemandRows = useMemo(() => {
    const rows: Array<{
      id: string;
      workOrderId: string;
      workOrderNumber: string;
      productName: string;
      plantId: string;
      remainingOrderQty: number;
      materialId: string;
      materialCode: string;
      materialName: string;
      unit: string;
      requiredQty: number;
      availableQty: number;
      reservedQty: number;
      shortageQty: number;
    }> = [];

    data.workOrders
      .filter(
        (wo) =>
          wo.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || wo.plantId === selectedPlantId) &&
          wo.status !== 'Completed' &&
          wo.status !== 'Cancelled'
      )
      .forEach((wo) => {
        const bom = data.boms.find((b) => b.productId === wo.productId);
        if (!bom) return;
        const remainingQty = Math.max(0, wo.plannedQty - wo.goodQty);
        bom.items.forEach((item) => {
          const requiredQty =
            Math.ceil(
              item.qtyPerUnit * remainingQty * (1 + (item.wastagePct || 0) / 100) * 100
            ) / 100;
          const plantMat = data.rawMaterials.find(
            (rm) => rm.id === item.rawMaterialId && rm.plantId === wo.plantId
          );
          const companyMat =
            plantMat ??
            data.rawMaterials.find(
              (rm) =>
                rm.companyId === wo.companyId &&
                (rm.id === item.rawMaterialId || rm.code === item.rawMaterialCode)
            );
          const availableQty = companyMat?.availableQty ?? 0;
          const reservedQty = companyMat?.reservedQty ?? 0;
          const shortageQty = Math.max(
            0,
            Math.round((requiredQty - availableQty) * 100) / 100
          );
          rows.push({
            id: `${wo.id}-${item.rawMaterialId}`,
            workOrderId: wo.id,
            workOrderNumber: wo.workOrderNumber,
            productName: wo.productName,
            plantId: wo.plantId,
            remainingOrderQty: remainingQty,
            materialId: companyMat?.id ?? item.rawMaterialId,
            materialCode: item.rawMaterialCode,
            materialName: item.rawMaterialName,
            unit: item.unit,
            requiredQty,
            availableQty,
            reservedQty,
            shortageQty,
          });
        });
      });
    return rows;
  }, [data.workOrders, data.boms, data.rawMaterials, selectedCompanyId, selectedPlantId]);

  const bomDemandColumns: DataColumn<(typeof bomDemandRows)[number]>[] = [
    {
      key: 'wo',
      header: 'Work Order',
      sortable: true,
      sortValue: (r) => r.workOrderNumber,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {r.workOrderNumber}
          </div>
          <div className="text-xs text-slate-500 truncate max-w-[190px]">
            {r.productName} ({formatNumber(r.remainingOrderQty)} rem)
          </div>
        </div>
      ),
    },
    {
      key: 'material',
      header: 'BOM Raw Material',
      sortable: true,
      sortValue: (r) => r.materialName,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.materialName}</div>
          <div className="font-mono text-[11px] text-slate-500">
            {r.materialCode} · {plantNameMap.get(r.plantId) ?? r.plantId}
          </div>
        </div>
      ),
    },
    {
      key: 'required',
      header: 'BOM Required',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.requiredQty,
      render: (r) => (
        <span className="tabular-nums font-medium text-slate-800">
          {formatNumber(r.requiredQty)} {r.unit}
        </span>
      ),
    },
    {
      key: 'available',
      header: 'Available Stock',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.availableQty,
      render: (r) => (
        <span className="tabular-nums text-slate-700">
          {formatNumber(r.availableQty)} {r.unit}
        </span>
      ),
    },
    {
      key: 'shortage',
      header: 'Status / Shortage',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.shortageQty,
      render: (r) =>
        r.shortageQty > 0 ? (
          <StatusBadge status="Shortage Detected" />
        ) : (
          <StatusBadge status="Sufficient" />
        ),
    },
  ];

  // Derived real-time inventory summaries
  const activeMaterials = materials.filter((m) => m.status === 'Active');
  const lowStockMaterials = activeMaterials.filter(
    (m) => m.availableQty < m.reorderLevel
  );
  const totalAvailableValue = activeMaterials.reduce(
    (acc, m) => acc + m.availableQty * m.unitCostInr,
    0
  );
  const categoryOptions = useMemo(() => {
    const cats = Array.from(new Set(materials.map((m) => m.category)));
    return cats.map((c) => ({ label: c, value: c }));
  }, [materials]);

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          canManageFull
            ? 'Procurement & Stores · Raw Materials & Stock Ledger'
            : 'Procurement & Stores · Read-Only Stock & BOM Overview'
        }
        title="Raw Material & Inventory Management"
        description={
          canManageFull
            ? 'Maintain raw-material master records, receive incoming deliveries, issue materials to production, adjust stock counts, and audit stock movements.'
            : 'Monitor raw material stock balances, low-stock alerts, BOM work-order demand, and movement history. Stock modifications are restricted to Store & Procurement Manager.'
        }
        actions={
          canManageFull ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowDownLeft className="w-4 h-4" />}
                onClick={() => openTxModal('Receipt')}
                disabled={activeMaterials.length === 0}
              >
                Receive
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowUpRight className="w-4 h-4" />}
                onClick={() => openTxModal('Issue')}
                disabled={activeMaterials.length === 0}
              >
                Issue
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<SlidersHorizontal className="w-4 h-4" />}
                onClick={() => openTxModal('Adjustment')}
                disabled={activeMaterials.length === 0}
              >
                Adjust Stock
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={openAddMaterial}
              >
                Add Raw Material
              </Button>
            </div>
          ) : isPlantManager ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<GitPullRequest className="w-4 h-4" />}
              onClick={() => navigate('/requests?newMaterial=1')}
            >
              Raise Material Request
            </Button>
          ) : undefined
        }
      />

      {/* Real-time KPI Summaries */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Raw Materials"
          value={activeMaterials.length}
          detail={`${materials.length} total SKUs defined`}
          icon={<Boxes className="w-4 h-4" />}
          onClick={() => {
            setLowStockOnlyFilter(false);
            setActiveTab('materials');
          }}
          actionLabel="Material master"
        />
        <StatCard
          label="Low-Stock Materials"
          value={lowStockMaterials.length}
          detail="Available qty below minimum stock"
          tone={lowStockMaterials.length > 0 ? 'critical' : 'positive'}
          icon={<AlertTriangle className="w-4 h-4" />}
          onClick={() => {
            setActiveTab('inventory');
            setLowStockOnlyFilter((prev) => !prev);
          }}
          actionLabel={lowStockOnlyFilter ? 'Show all stock' : 'Filter low stock'}
        />
        <StatCard
          label="Available Inventory Value"
          value={formatINR(totalAvailableValue)}
          detail="Live valuation of available stock"
        />
        <StatCard
          label="Stock Movements"
          value={movements.length}
          detail="Receipts, issues & adjustments"
          icon={<History className="w-4 h-4" />}
          onClick={() => setActiveTab('movements')}
          actionLabel="View history"
        />
      </div>

      {/* Low-Stock Alert Banner */}
      {lowStockMaterials.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>{lowStockMaterials.length} raw material(s)</strong> are currently
              below their minimum stock level:{' '}
              {lowStockMaterials.map((m) => `${m.code} (${m.availableQty}/${m.reorderLevel} ${m.baseUnit})`).join(', ')}.
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setActiveTab('inventory');
              setLowStockOnlyFilter((prev) => !prev);
            }}
          >
            {lowStockOnlyFilter ? 'Show All Materials' : 'View Low Stock Only'}
          </Button>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'inventory'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Inventory Stock ({activeInventoryRows.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('materials')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'materials'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Raw Materials ({materials.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('bom-demand')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'bom-demand'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          BOM &amp; Work Order Demand ({bomDemandRows.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('movements')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'movements'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Stock Movement History ({movements.length})
        </button>
      </div>

      {activeTab === 'inventory' && (
        <DataTable
          rows={activeInventoryRows}
          columns={inventoryColumns}
          searchPlaceholder="Search stock by material code, name, plant, or bin..."
          searchPredicate={(m, q) =>
            m.name.toLowerCase().includes(q) ||
            m.code.toLowerCase().includes(q) ||
            m.warehouseLocation.toLowerCase().includes(q) ||
            (plantNameMap.get(m.plantId) ?? '').toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'category',
              label: 'Category',
              options: categoryOptions,
              predicate: (m, v) => m.category === v,
            },
            {
              key: 'stockCondition',
              label: 'Stock Status',
              options: [
                { label: 'Low Stock', value: 'low' },
                { label: 'Out of Stock', value: 'out' },
                { label: 'Sufficient', value: 'ok' },
              ],
              predicate: (m, v) => {
                if (v === 'out') return m.availableQty <= 0;
                if (v === 'low') return m.availableQty > 0 && m.availableQty < m.reorderLevel;
                return m.availableQty >= m.reorderLevel;
              },
            },
          ]}
          onView={(m) => setViewingMaterial(m)}
          renderExtraActions={
            canManageFull
              ? (m) => (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openTxModal('Receipt', m.id)}
                      title="Receive material"
                      className="px-2 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded cursor-pointer"
                    >
                      Receive
                    </button>
                    <button
                      type="button"
                      onClick={() => openTxModal('Issue', m.id)}
                      title="Issue material"
                      className="px-2 py-1 text-[11px] font-medium text-[#0F2744] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      Issue
                    </button>
                    <button
                      type="button"
                      onClick={() => openTxModal('Adjustment', m.id)}
                      title="Adjust stock"
                      className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      Adjust
                    </button>
                  </div>
                )
              : isPlantManager
              ? (m) => (
                  <button
                    type="button"
                    onClick={() => navigate(`/requests?newMaterial=1&materialId=${m.id}`)}
                    className="px-2.5 py-1 text-[11px] font-medium text-[#142B4A] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer whitespace-nowrap"
                  >
                    Request Material
                  </button>
                )
              : undefined
          }
        />
      )}

      {activeTab === 'materials' && (
        <DataTable
          rows={materials}
          columns={materialMasterColumns}
          searchPlaceholder="Search raw materials by ID, code, name, category, or supplier..."
          searchPredicate={(m, q) =>
            m.id.toLowerCase().includes(q) ||
            m.code.toLowerCase().includes(q) ||
            m.name.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q) ||
            (supplierNameMap.get(m.primarySupplierId) ?? '').toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'category',
              label: 'Category',
              options: categoryOptions,
              predicate: (m, v) => m.category === v,
            },
            {
              key: 'status',
              label: 'Status',
              options: [
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' },
              ],
              predicate: (m, v) => m.status === v,
            },
          ]}
          onView={(m) => setViewingMaterial(m)}
          onEdit={canManageFull ? openEditMaterial : undefined}
          onDelete={canManageFull ? (m) => setDeletingMaterial(m) : undefined}
          renderExtraActions={
            canManageFull
              ? (m) => {
                  const isActive = m.status === 'Active';
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        setStatusToggleMaterial({
                          material: m,
                          nextStatus: isActive ? 'Inactive' : 'Active',
                        })
                      }
                      title={isActive ? 'Deactivate material' : 'Activate material'}
                      aria-label={isActive ? 'Deactivate material' : 'Activate material'}
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        isActive
                          ? 'text-slate-500 hover:text-amber-700 hover:bg-amber-50'
                          : 'text-emerald-600 hover:bg-emerald-50'
                      }`}
                    >
                      {isActive ? (
                        <PowerOff className="w-4 h-4" />
                      ) : (
                        <Power className="w-4 h-4" />
                      )}
                    </button>
                  );
                }
              : undefined
          }
        />
      )}

      {activeTab === 'bom-demand' && (
        <DataTable
          rows={bomDemandRows}
          columns={bomDemandColumns}
          searchPlaceholder="Search BOM requirements by work order, product, or material..."
          searchPredicate={(r, q) =>
            r.workOrderNumber.toLowerCase().includes(q) ||
            r.productName.toLowerCase().includes(q) ||
            r.materialCode.toLowerCase().includes(q) ||
            r.materialName.toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'readiness',
              label: 'Availability',
              options: [
                { label: 'Shortage Detected', value: 'shortage' },
                { label: 'Sufficient', value: 'ok' },
              ],
              predicate: (r, v) =>
                v === 'shortage' ? r.shortageQty > 0 : r.shortageQty === 0,
            },
          ]}
          renderExtraActions={
            canRaiseMaterialRequest
              ? (r) => (
                  <button
                    type="button"
                    onClick={() => {
                      const reqQty = r.shortageQty > 0 ? r.shortageQty : r.requiredQty;
                      navigate(
                        `/requests?newMaterial=1&materialId=${r.materialId}&workOrderId=${r.workOrderId}&qty=${reqQty}`
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#142B4A] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardList className="w-3 h-3" />
                    <span>Request Material</span>
                  </button>
                )
              : undefined
          }
          emptyTitle="No active BOM material requirements"
          emptyDescription="Active work orders with mapped Bills of Materials will show required vs. available stock here."
        />
      )}

      {activeTab === 'movements' && (
        <DataTable
          rows={movements}
          columns={movementColumns}
          searchPlaceholder="Search movements by number, material code/name, reference, or handler..."
          searchPredicate={(sm, q) =>
            sm.movementNumber.toLowerCase().includes(q) ||
            sm.rawMaterialCode.toLowerCase().includes(q) ||
            sm.rawMaterialName.toLowerCase().includes(q) ||
            sm.referenceNumber.toLowerCase().includes(q) ||
            sm.performedBy.toLowerCase().includes(q) ||
            (sm.remarks ?? '').toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'movementType',
              label: 'Type',
              options: [
                { label: 'Receipt', value: 'Receipt' },
                { label: 'Issue', value: 'Issue' },
                { label: 'Adjustment', value: 'Adjustment' },
                { label: 'Reservation', value: 'Reservation' },
                { label: 'Return', value: 'Return' },
              ],
              predicate: (sm, v) => sm.movementType === v,
            },
          ]}
          emptyTitle="No stock movements recorded"
          emptyDescription="Receipts, production issues, and stock adjustments will appear here immediately."
        />
      )}

      {/* View Material Details Drawer */}
      <Drawer
        open={Boolean(viewingMaterial)}
        onClose={() => setViewingMaterial(null)}
        title={viewingMaterial?.name ?? ''}
        subtitle={`${viewingMaterial?.id ?? ''} · ${viewingMaterial?.code ?? ''}`}
        footer={
          viewingMaterial ? (
            canManageFull ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = viewingMaterial;
                    setViewingMaterial(null);
                    openEditMaterial(target);
                  }}
                >
                  Edit Material
                </Button>
                {viewingMaterial.status === 'Active' && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const id = viewingMaterial.id;
                        setViewingMaterial(null);
                        openTxModal('Receipt', id);
                      }}
                    >
                      Receive
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const id = viewingMaterial.id;
                        setViewingMaterial(null);
                        openTxModal('Issue', id);
                      }}
                    >
                      Issue
                    </Button>
                  </>
                )}
              </div>
            ) : isPlantManager ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<GitPullRequest className="w-3.5 h-3.5" />}
                onClick={() => {
                  const id = viewingMaterial.id;
                  setViewingMaterial(null);
                  navigate(`/requests?newMaterial=1&materialId=${id}`);
                }}
              >
                Raise Material Request
              </Button>
            ) : undefined
          ) : undefined
        }
      >
        {viewingMaterial && (
          <div className="space-y-6">
            <div className="space-y-1">
              <DetailRow label="Material ID" value={viewingMaterial.id} />
              <DetailRow label="Material Code" value={viewingMaterial.code} />
              <DetailRow label="Material Name" value={viewingMaterial.name} />
              <DetailRow label="Category" value={viewingMaterial.category} />
              <DetailRow label="Unit of Measurement" value={viewingMaterial.baseUnit} />
              <DetailRow
                label="Plant"
                value={plantNameMap.get(viewingMaterial.plantId) ?? viewingMaterial.plantId}
              />
              <DetailRow
                label="Warehouse Location"
                value={viewingMaterial.warehouseLocation}
              />
              <DetailRow
                label="Preferred Supplier"
                value={supplierNameMap.get(viewingMaterial.primarySupplierId) ?? '—'}
              />
              <DetailRow
                label="Unit Cost (INR)"
                value={formatINR(viewingMaterial.unitCostInr)}
              />
              <DetailRow
                label="Minimum Stock Level"
                value={`${formatNumber(viewingMaterial.reorderLevel)} ${viewingMaterial.baseUnit}`}
              />
              <DetailRow
                label="Stock Status"
                value={<StatusBadge status={getStockStatusLabel(viewingMaterial)} />}
              />
              <DetailRow
                label="Material Status"
                value={<StatusBadge status={viewingMaterial.status} />}
              />
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-1">
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Inventory Stock Buckets
              </h3>
              <DetailRow
                label="Available Quantity"
                value={`${formatNumber(viewingMaterial.availableQty)} ${viewingMaterial.baseUnit}`}
              />
              <DetailRow
                label="Reserved Quantity"
                value={`${formatNumber(viewingMaterial.reservedQty)} ${viewingMaterial.baseUnit}`}
              />
              <DetailRow
                label="Issued Quantity"
                value={`${formatNumber(viewingMaterial.issuedQty)} ${viewingMaterial.baseUnit}`}
              />
              <DetailRow
                label="Consumed Quantity"
                value={`${formatNumber(viewingMaterial.consumedQty)} ${viewingMaterial.baseUnit}`}
              />
              <DetailRow
                label="Returned Quantity"
                value={`${formatNumber(viewingMaterial.returnedQty)} ${viewingMaterial.baseUnit}`}
              />
              <DetailRow
                label="Damaged Quantity"
                value={`${formatNumber(viewingMaterial.damagedQty)} ${viewingMaterial.baseUnit}`}
              />
              <DetailRow
                label="Quality-Hold Quantity"
                value={`${formatNumber(viewingMaterial.qualityHoldQty)} ${viewingMaterial.baseUnit}`}
              />
            </div>

            <div className="border-t border-slate-200 pt-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Recent Movements ({movements.filter((sm) => sm.rawMaterialCode === viewingMaterial.code).length})
              </h3>
              <ul className="divide-y divide-slate-100 text-xs">
                {movements
                  .filter((sm) => sm.rawMaterialCode === viewingMaterial.code)
                  .slice(0, 5)
                  .map((sm) => (
                    <li
                      key={sm.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-medium text-slate-900">
                          {sm.movementType} · {sm.referenceNumber}
                        </div>
                        <div className="text-slate-500">
                          {formatDateShort(sm.movementDate)} · {sm.performedBy}
                        </div>
                      </div>
                      <span className="tabular-nums font-semibold text-slate-800">
                        {formatNumber(sm.quantity)} {sm.unit}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Raw Material Modal */}
      <Modal
        open={materialModalOpen}
        onClose={closeMaterialModal}
        title={
          editingMaterial
            ? `Edit Raw Material · ${editingMaterial.code}`
            : 'Add Raw Material'
        }
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={closeMaterialModal}
            >
              Cancel
            </Button>
            <Button type="submit" form="rm-form" variant="primary" size="sm">
              {editingMaterial ? 'Save Changes' : 'Create Material'}
            </Button>
          </>
        }
      >
        <form id="rm-form" onSubmit={saveMaterial} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Material ID
              </label>
              <input
                disabled
                value={materialForm.id}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Material Code *
              </label>
              <input
                value={materialForm.code}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, code: e.target.value })
                }
                placeholder="e.g., RM-CU-18"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {materialErrors.code && (
                <p className="text-[11px] text-red-600 mt-1">{materialErrors.code}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={materialForm.status}
                onChange={(e) =>
                  setMaterialForm({
                    ...materialForm,
                    status: e.target.value as RawMaterial['status'],
                  })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Material Name *
              </label>
              <input
                value={materialForm.name}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, name: e.target.value })
                }
                placeholder="e.g., Enamelled Copper Wire"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {materialErrors.name && (
                <p className="text-[11px] text-red-600 mt-1">{materialErrors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category *
              </label>
              <input
                list="rm-categories"
                value={materialForm.category}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, category: e.target.value })
                }
                placeholder="e.g., Conductors"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="rm-categories">
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              {materialErrors.category && (
                <p className="text-[11px] text-red-600 mt-1">{materialErrors.category}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit of Measurement *
              </label>
              <input
                list="rm-units"
                value={materialForm.baseUnit}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, baseUnit: e.target.value })
                }
                placeholder="kg"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="rm-units">
                {MATERIAL_UNITS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
              {materialErrors.baseUnit && (
                <p className="text-[11px] text-red-600 mt-1">{materialErrors.baseUnit}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Minimum Stock Level *
              </label>
              <input
                type="number"
                min={0}
                value={materialForm.reorderLevel}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, reorderLevel: e.target.value })
                }
                placeholder="e.g., 200"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
              {materialErrors.reorderLevel && (
                <p className="text-[11px] text-red-600 mt-1">
                  {materialErrors.reorderLevel}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Available Qty *
              </label>
              <input
                type="number"
                min={0}
                value={materialForm.availableQty}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, availableQty: e.target.value })
                }
                placeholder="0"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
              {materialErrors.availableQty && (
                <p className="text-[11px] text-red-600 mt-1">
                  {materialErrors.availableQty}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preferred Supplier *
              </label>
              <select
                value={materialForm.primarySupplierId}
                onChange={(e) =>
                  setMaterialForm({
                    ...materialForm,
                    primarySupplierId: e.target.value,
                  })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Supplier</option>
                {companySuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
              {materialErrors.primarySupplierId && (
                <p className="text-[11px] text-red-600 mt-1">
                  {materialErrors.primarySupplierId}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plant *
              </label>
              <select
                value={materialForm.plantId}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, plantId: e.target.value })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Plant</option>
                {scopedPlants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
              {materialErrors.plantId && (
                <p className="text-[11px] text-red-600 mt-1">{materialErrors.plantId}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Warehouse Location
              </label>
              <input
                value={materialForm.warehouseLocation}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, warehouseLocation: e.target.value })
                }
                placeholder="e.g., Bay A-02"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit Cost (INR)
              </label>
              <input
                type="number"
                min={0}
                value={materialForm.unitCostInr}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, unitCostInr: e.target.value })
                }
                placeholder="e.g., 450"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Stock Transaction Modal (Receive / Issue / Adjust) */}
      <Modal
        open={txModalOpen}
        onClose={closeTxModal}
        title={
          txForm.type === 'Receipt'
            ? 'Receive Raw Materials'
            : txForm.type === 'Issue'
            ? 'Issue Raw Materials'
            : 'Adjust Inventory Stock'
        }
        maxWidthClass="max-w-lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeTxModal}>
              Cancel
            </Button>
            <Button type="submit" form="stock-tx-form" variant="primary" size="sm">
              Confirm {txForm.type}
            </Button>
          </>
        }
      >
        <form id="stock-tx-form" onSubmit={submitTransaction} noValidate autoComplete="off" className="space-y-4">
          {txError && (
            <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {txError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Transaction Type
              </label>
              <select
                value={txForm.type}
                onChange={(e) => {
                  setTxError(null);
                  setTxForm({
                    ...txForm,
                    type: e.target.value as 'Receipt' | 'Issue' | 'Adjustment',
                  });
                }}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Receipt">Receive Materials (GRN)</option>
                <option value="Issue">Issue Materials</option>
                <option value="Adjustment">Adjust Stock</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Transaction Date *
              </label>
              <input
                type="date"
                value={txForm.movementDate}
                onChange={(e) =>
                  setTxForm({ ...txForm, movementDate: e.target.value })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Raw Material *
            </label>
            <select
              value={txForm.materialId}
              onChange={(e) => {
                setTxError(null);
                setTxForm({ ...txForm, materialId: e.target.value });
              }}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            >
              <option value="">Select Raw Material</option>
              {activeMaterials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} — {m.name} (Avail: {m.availableQty} {m.baseUnit})
                </option>
              ))}
            </select>
          </div>

          {selectedTxMaterial && (
            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <div>
                <div className="text-slate-500">Current Available</div>
                <div className="font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatNumber(selectedTxMaterial.availableQty)} {selectedTxMaterial.baseUnit}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Minimum Stock</div>
                <div className="font-medium text-slate-700 tabular-nums mt-0.5">
                  {formatNumber(selectedTxMaterial.reorderLevel)} {selectedTxMaterial.baseUnit}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Plant</div>
                <div className="font-medium text-slate-700 mt-0.5">
                  {plantNameMap.get(selectedTxMaterial.plantId) ?? selectedTxMaterial.plantId}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {txForm.type === 'Adjustment' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Adjustment Direction
                </label>
                <select
                  value={txForm.adjustmentDirection}
                  onChange={(e) => {
                    setTxError(null);
                    setTxForm({
                      ...txForm,
                      adjustmentDirection: e.target.value as 'Increase' | 'Decrease',
                    });
                  }}
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="Increase">Increase Stock (+)</option>
                  <option value="Decrease">Decrease Stock (-)</option>
                </select>
              </div>
            )}
            <div className={txForm.type === 'Adjustment' ? '' : 'sm:col-span-2'}>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Quantity ({selectedTxMaterial?.baseUnit ?? 'Unit'}) *
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={txForm.quantity}
                onChange={(e) => {
                  setTxError(null);
                  setTxForm({ ...txForm, quantity: e.target.value });
                }}
                placeholder="Enter positive quantity"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reference Number *
            </label>
            <input
              value={txForm.referenceNumber}
              onChange={(e) =>
                setTxForm({ ...txForm, referenceNumber: e.target.value })
              }
              placeholder="e.g., GRN-26-425 / WO-IND-2601 / ADJ-26-101"
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Remarks / Reason
            </label>
            <textarea
              rows={2}
              value={txForm.remarks}
              onChange={(e) => setTxForm({ ...txForm, remarks: e.target.value })}
              placeholder="Supplier challan, shift work order, or cycle-count adjustment reason"
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Activate / Deactivate Material Confirmation */}
      <ConfirmDialog
        open={Boolean(statusToggleMaterial)}
        onClose={() => setStatusToggleMaterial(null)}
        onConfirm={handleConfirmMaterialStatus}
        title={`${
          statusToggleMaterial?.nextStatus === 'Active' ? 'Activate' : 'Deactivate'
        } Raw Material?`}
        description={`Set "${statusToggleMaterial?.material.name}" (${statusToggleMaterial?.material.code}) status to ${statusToggleMaterial?.nextStatus}?`}
        confirmLabel={
          statusToggleMaterial?.nextStatus === 'Active' ? 'Activate' : 'Deactivate'
        }
        destructive={statusToggleMaterial?.nextStatus === 'Inactive'}
      />

      {/* Delete Material Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingMaterial)}
        onClose={() => setDeletingMaterial(null)}
        onConfirm={() => deletingMaterial && deleteRawMaterial(deletingMaterial.id)}
        title="Delete Raw Material?"
        description={`Remove "${deletingMaterial?.name}" from warehouse inventory?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
