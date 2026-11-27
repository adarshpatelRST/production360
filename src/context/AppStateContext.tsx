import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DemoDataset, INITIAL_DEMO_DATA } from '../data/mockData';
import {
  AppNotification,
  BOM,
  Company,
  FinishedGood,
  OperationalRequest,
  Plant,
  Product,
  ProductionEntry,
  ProductionPlan,
  QualityInspection,
  RawMaterial,
  RequestHistoryEvent,
  RequestStatus,
  RequestType,
  Shift,
  StockMovement,
  Supplier,
  UserProfile,
  UserRole,
  WorkOrder,
} from '../types';
import { getLocalDateTimeStamp, getLocalIsoDate } from '../utils/formatters';

const STORAGE_DATA_KEY = 'production360_demo_data_v9';
const STORAGE_USER_KEY = 'production360_demo_user_id_v1';
const STORAGE_COMPANY_KEY = 'production360_demo_company_id_v1';
const STORAGE_PLANT_KEY = 'production360_demo_plant_id_v1';

export interface StockTransactionInput {
  materialId: string;
  type: 'Receipt' | 'Issue' | 'Adjustment';
  quantity: number;
  adjustmentDirection?: 'Increase' | 'Decrease';
  referenceNumber: string;
  performedBy: string;
  movementDate: string;
  remarks?: string;
}

interface AppStateContextValue {
  data: DemoDataset;
  currentUser: UserProfile | null;
  selectedCompanyId: string;
  selectedPlantId: string; // 'all' or specific plantId
  setSelectedCompanyId: (companyId: string) => void;
  setSelectedPlantId: (plantId: string) => void;
  loginAsUser: (userId: string) => void;
  switchRoleDemo: (role: UserRole) => void;
  logout: () => void;
  resetDemoData: () => void;
  notifications: AppNotification[];
  scopedPlants: Plant[];
  // Generic entity CRUD helpers
  upsertCompany: (company: Company) => void;
  deleteCompany: (id: string) => void;
  upsertPlant: (plant: Plant) => void;
  deletePlant: (id: string) => void;
  upsertUser: (user: UserProfile) => { ok: boolean; error?: string };
  deleteUser: (id: string) => { ok: boolean; error?: string };
  upsertProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  upsertBom: (bom: BOM) => void;
  deleteBom: (id: string) => void;
  upsertSupplier: (supplier: Supplier) => void;
  deleteSupplier: (id: string) => void;
  upsertRawMaterial: (material: RawMaterial) => { ok: boolean; error?: string };
  deleteRawMaterial: (id: string) => { ok: boolean; error?: string };
  upsertProductionPlan: (plan: ProductionPlan) => void;
  deleteProductionPlan: (id: string) => void;
  upsertWorkOrder: (workOrder: WorkOrder) => void;
  deleteWorkOrder: (id: string) => void;
  upsertShift: (shift: Shift) => void;
  deleteShift: (id: string) => void;
  upsertQualityInspection: (inspection: QualityInspection) => void;
  recordQualityInspection: (
    inspection: QualityInspection
  ) => { ok: boolean; error?: string; inspection?: QualityInspection };
  deleteQualityInspection: (id: string) => void;
  upsertRequest: (request: OperationalRequest) => void;
  saveRequestDraft: (
    request: Omit<OperationalRequest, 'history' | 'ageingHours' | 'comments'> & {
      history?: RequestHistoryEvent[];
      ageingHours?: number;
      comments?: string;
    },
    submitImmediately?: boolean
  ) => { ok: boolean; error?: string; request?: OperationalRequest };
  submitRequest: (
    requestId: string
  ) => { ok: boolean; error?: string; request?: OperationalRequest };
  processRequestAction: (input: {
    requestId: string;
    action:
      | 'review'
      | 'approve'
      | 'partial_approve'
      | 'reject'
      | 'start_progress'
      | 'complete'
      | 'cancel'
      | 'add_remark';
    remarks?: string;
    approvedQty?: number;
    rejectedQty?: number;
  }) => { ok: boolean; error?: string; request?: OperationalRequest };
  issueMaterialForRequest: (input: {
    requestId: string;
    materialId: string;
    quantity: number;
    referenceNumber?: string;
    remarks?: string;
  }) => { ok: boolean; error?: string; request?: OperationalRequest };
  deleteRequest: (id: string) => void;
  upsertFinishedGood: (fg: FinishedGood) => void;
  deleteFinishedGood: (id: string) => void;
  recordProductionEntry: (
    entry: Omit<ProductionEntry, 'id' | 'entryNumber' | 'totalQty' | 'reviewStatus'> & {
      entryNumber?: string;
      producedQty?: number;
      reviewStatus?: ProductionEntry['reviewStatus'];
    },
    options?: { approveOverrun?: boolean }
  ) => { ok: boolean; error?: string; entry?: ProductionEntry };
  reviewProductionEntry: (
    entryId: string,
    review: {
      status: 'Reviewed' | 'Flagged';
      reviewedBy: string;
      reviewedDate: string;
      reviewRemarks?: string;
    }
  ) => void;
  recordStockTransaction: (tx: StockTransactionInput) => { ok: boolean; error?: string };
}

const AppStateContext = createContext<AppStateContextValue | undefined>(undefined);

function getRequestSortKey(req: OperationalRequest): string {
  if (req.createdAt) return req.createdAt;
  const firstHist = req.history?.[0]?.timestamp;
  if (firstHist) return firstHist;
  return `${req.submittedDate} 00:00`;
}

function sortRequestsNewestFirst(list: OperationalRequest[]): OperationalRequest[] {
  return [...list].sort((a, b) => {
    const cmp = getRequestSortKey(b).localeCompare(getRequestSortKey(a));
    if (cmp !== 0) return cmp;
    return b.requestNumber.localeCompare(a.requestNumber);
  });
}

export function getNextProductionEntryNumber(entries: ProductionEntry[]): string {
  let maxNum = 1000;
  for (const e of entries) {
    const match = /(\d+)$/.exec(e.entryNumber.trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `PE-26-${maxNum + 1}`;
}

export function getNextInspectionNumber(inspections: QualityInspection[]): string {
  let maxNum = 80;
  for (const q of inspections) {
    const match = /(\d+)$/.exec(q.inspectionNumber.trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `INSP-26-${String(maxNum + 1).padStart(3, '0')}`;
}

function getProductionEntrySortKey(entry: ProductionEntry): string {
  if (entry.createdAt) return entry.createdAt;
  return `${entry.entryDate} 00:00:00`;
}

export function sortProductionEntriesNewestFirst(
  list: ProductionEntry[]
): ProductionEntry[] {
  return [...list].sort((a, b) => {
    const cmp = getProductionEntrySortKey(b).localeCompare(getProductionEntrySortKey(a));
    if (cmp !== 0) return cmp;
    return b.entryNumber.localeCompare(a.entryNumber, undefined, { numeric: true });
  });
}

function getQualityInspectionSortKey(q: QualityInspection): string {
  if (q.createdAt) return q.createdAt;
  return `${q.inspectionDate} 00:00:00`;
}

export function sortQualityInspectionsNewestFirst(
  list: QualityInspection[]
): QualityInspection[] {
  return [...list].sort((a, b) => {
    const cmp = getQualityInspectionSortKey(b).localeCompare(
      getQualityInspectionSortKey(a)
    );
    if (cmp !== 0) return cmp;
    return b.inspectionNumber.localeCompare(a.inspectionNumber, undefined, {
      numeric: true,
    });
  });
}

function loadInitialData(): DemoDataset {
  try {
    const raw = localStorage.getItem(STORAGE_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoDataset>;
      const mergedRequests = sortRequestsNewestFirst(
        parsed.requests ?? structuredClone(INITIAL_DEMO_DATA.requests)
      );
      const mergedEntries = sortProductionEntriesNewestFirst(
        parsed.productionEntries ?? structuredClone(INITIAL_DEMO_DATA.productionEntries)
      );
      const mergedInspections = sortQualityInspectionsNewestFirst(
        parsed.qualityInspections ?? structuredClone(INITIAL_DEMO_DATA.qualityInspections)
      );
      return {
        ...structuredClone(INITIAL_DEMO_DATA),
        ...parsed,
        requests: mergedRequests,
        productionEntries: mergedEntries,
        qualityInspections: mergedInspections,
        purchaseRequests:
          parsed.purchaseRequests ?? structuredClone(INITIAL_DEMO_DATA.purchaseRequests),
        stockMovements:
          parsed.stockMovements ?? structuredClone(INITIAL_DEMO_DATA.stockMovements),
      };
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = structuredClone(INITIAL_DEMO_DATA);
  initial.requests = sortRequestsNewestFirst(initial.requests);
  initial.productionEntries = sortProductionEntriesNewestFirst(initial.productionEntries);
  initial.qualityInspections = sortQualityInspectionsNewestFirst(
    initial.qualityInspections
  );
  return initial;
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((existing) => existing.id === item.id);
  if (idx >= 0) {
    const next = [...list];
    next[idx] = item;
    return next;
  }
  return [item, ...list];
}

function getApproverRoleRequirementMessage(type: RequestType): string {
  switch (type) {
    case 'Material Request':
    case 'Purchase Request':
      return `Only Store & Procurement Manager users can approve, reject, or process ${type}s.`;
    case 'Production Request':
      return 'Only Plant / Production Manager users can approve, reject, or process Production Requests.';
    case 'Quality Request':
      return 'Only Quality Manager / Inspector users can approve, reject, or process Quality Requests.';
  }
}

function computePlanMaterialStatus(
  plan: ProductionPlan,
  boms: BOM[],
  rawMaterials: RawMaterial[]
): ProductionPlan['materialStatus'] {
  const bom = boms.find((b) => b.productId === plan.productId);
  if (!bom) return 'Ready';
  const hasShortage = bom.items.some((item) => {
    const requiredQty =
      Math.ceil(
        item.qtyPerUnit * plan.plannedQty * (1 + (item.wastagePct || 0) / 100) * 100
      ) / 100;
    const plantMat = rawMaterials.find(
      (rm) => rm.id === item.rawMaterialId && rm.plantId === plan.plantId
    );
    const companyMat =
      plantMat ??
      rawMaterials.find(
        (rm) =>
          rm.companyId === plan.companyId &&
          (rm.id === item.rawMaterialId || rm.code === item.rawMaterialCode)
      );
    const availableQty = companyMat?.availableQty ?? 0;
    return requiredQty > availableQty;
  });
  return hasShortage ? 'Shortage Detected' : 'Ready';
}

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<DemoDataset>(loadInitialData);

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_USER_KEY);
    } catch {
      return null;
    }
  });

  const [selectedCompanyId, setSelectedCompanyIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_COMPANY_KEY) || INITIAL_DEMO_DATA.companies[0].id;
    } catch {
      return INITIAL_DEMO_DATA.companies[0].id;
    }
  });

  const [selectedPlantId, setSelectedPlantIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PLANT_KEY) || 'all';
    } catch {
      return 'all';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data]);

  const currentUser = useMemo(
    () => data.users.find((u) => u.id === currentUserId) ?? null,
    [data.users, currentUserId]
  );

  const setSelectedCompanyId = (companyId: string) => {
    setSelectedCompanyIdState(companyId);
    setSelectedPlantIdState('all');
    try {
      localStorage.setItem(STORAGE_COMPANY_KEY, companyId);
      localStorage.setItem(STORAGE_PLANT_KEY, 'all');
    } catch {
      // ignore
    }
  };

  const setSelectedPlantId = (plantId: string) => {
    setSelectedPlantIdState(plantId);
    try {
      localStorage.setItem(STORAGE_PLANT_KEY, plantId);
    } catch {
      // ignore
    }
  };

  const loginAsUser = (userId: string) => {
    const found = data.users.find((u) => u.id === userId);
    if (!found) return;
    setCurrentUserId(found.id);
    setSelectedCompanyIdState(found.companyId);
    // Supervisors & Operators default to their assigned plant; Managers/Admin can see all plants in company
    const defaultPlant =
      found.role === UserRole.SUPERVISOR || found.role === UserRole.OPERATOR
        ? found.plantId
        : 'all';
    setSelectedPlantIdState(defaultPlant);
    try {
      localStorage.setItem(STORAGE_USER_KEY, found.id);
      localStorage.setItem(STORAGE_COMPANY_KEY, found.companyId);
      localStorage.setItem(STORAGE_PLANT_KEY, defaultPlant);
    } catch {
      // ignore
    }
  };

  const switchRoleDemo = (role: UserRole) => {
    if (currentUser?.role !== UserRole.SUPER_ADMIN) {
      return;
    }
    const match =
      data.users.find(
        (u) =>
          u.companyId === selectedCompanyId && u.role === role && u.status === 'Active'
      ) ?? data.users.find((u) => u.role === role && u.status === 'Active');
    if (match) {
      loginAsUser(match.id);
    }
  };

  const logout = () => {
    setCurrentUserId(null);
    try {
      localStorage.removeItem(STORAGE_USER_KEY);
    } catch {
      // ignore
    }
  };

  const resetDemoData = () => {
    const fresh = structuredClone(INITIAL_DEMO_DATA);
    setData(fresh);
    setSelectedCompanyIdState(fresh.companies[0].id);
    setSelectedPlantIdState('all');
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(fresh));
      localStorage.setItem(STORAGE_COMPANY_KEY, fresh.companies[0].id);
      localStorage.setItem(STORAGE_PLANT_KEY, 'all');
    } catch {
      // ignore
    }
  };

  const scopedPlants = useMemo(
    () => data.plants.filter((p) => p.companyId === selectedCompanyId),
    [data.plants, selectedCompanyId]
  );

  // Derived role-aware notifications from shared mock state (no fake telemetry)
  const notifications = useMemo<AppNotification[]>(() => {
    if (!currentUser) return [];
    const list: AppNotification[] = [];

    const companyMaterials = data.rawMaterials.filter(
      (m) =>
        m.companyId === selectedCompanyId &&
        (selectedPlantId === 'all' || m.plantId === selectedPlantId)
    );
    companyMaterials
      .filter((m) => m.status === 'Active' && m.availableQty < m.reorderLevel)
      .forEach((m) => {
        list.push({
          id: `notif-low-${m.id}`,
          title: `Low stock: ${m.code}`,
          description: `${m.name} at ${m.availableQty} ${m.baseUnit} (reorder level: ${m.reorderLevel} ${m.baseUnit}).`,
          severity: 'warning',
          targetRoute: '/inventory',
          timestampLabel: 'Active Alert',
        });
      });

    const companyWOs = data.workOrders.filter(
      (w) =>
        w.companyId === selectedCompanyId &&
        (selectedPlantId === 'all' || w.plantId === selectedPlantId)
    );
    const todayIso = getLocalIsoDate();
    companyWOs
      .filter((w) => w.status === 'On Hold' || (w.status !== 'Completed' && w.dueDate < todayIso))
      .forEach((w) => {
        list.push({
          id: `notif-wo-${w.id}`,
          title: `Attention: ${w.workOrderNumber}`,
          description: w.delayReason || `${w.productName} (${w.status}) due ${w.dueDate}.`,
          severity: 'critical',
          targetRoute: '/work-orders',
          timestampLabel: 'Schedule Alert',
        });
      });

    const companyInspections = data.qualityInspections.filter(
      (i) =>
        i.companyId === selectedCompanyId &&
        (selectedPlantId === 'all' || i.plantId === selectedPlantId)
    );
    companyInspections
      .filter(
        (i) =>
          i.disposition === 'Pending' ||
          i.disposition === 'In Progress' ||
          i.disposition === 'Rework Required'
      )
      .forEach((i) => {
        list.push({
          id: `notif-qa-${i.id}`,
          title: `Quality ${i.disposition}: ${i.inspectionNumber}`,
          description: `${i.reworkQty || i.inspectedQty} units of ${i.productName} awaiting closure.`,
          severity: 'warning',
          targetRoute: '/quality',
          timestampLabel: i.inspectionDate,
        });
      });

    const companyRequests = data.requests.filter(
      (r) =>
        r.companyId === selectedCompanyId &&
        (selectedPlantId === 'all' || r.plantId === selectedPlantId)
    );
    companyRequests
      .filter((r) => r.status === 'Submitted' || r.status === 'Pending Approval')
      .forEach((r) => {
        list.push({
          id: `notif-req-${r.id}`,
          title: `${r.requestNumber}: ${r.type}`,
          description: r.title,
          severity: r.priority === 'High' ? 'critical' : 'info',
          targetRoute: '/requests',
          timestampLabel: `${r.ageingHours}h open`,
        });
      });

    return list;
  }, [currentUser, data, selectedCompanyId, selectedPlantId]);

  const value: AppStateContextValue = {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    setSelectedCompanyId,
    setSelectedPlantId,
    loginAsUser,
    switchRoleDemo,
    logout,
    resetDemoData,
    notifications,
    scopedPlants,
    upsertCompany: (company) =>
      setData((prev) => ({ ...prev, companies: upsertById(prev.companies, company) })),
    deleteCompany: (id) => {
      const remaining = data.companies.filter((c) => c.id !== id);
      if (selectedCompanyId === id && remaining.length > 0) {
        setSelectedCompanyId(remaining[0].id);
      }
      setData((prev) => ({ ...prev, companies: prev.companies.filter((c) => c.id !== id) }));
    },
    upsertPlant: (plant) =>
      setData((prev) => ({ ...prev, plants: upsertById(prev.plants, plant) })),
    deletePlant: (id) => {
      if (selectedPlantId === id) {
        setSelectedPlantId('all');
      }
      setData((prev) => ({ ...prev, plants: prev.plants.filter((p) => p.id !== id) }));
    },
    upsertUser: (user) => {
      if (currentUser?.role !== UserRole.SUPER_ADMIN) {
        return { ok: false, error: 'Only Super Admin can manage user accounts.' };
      }
      const existingSuperAdmin = data.users.find(
        (u) => u.role === UserRole.SUPER_ADMIN
      );
      const existingTarget = data.users.find((u) => u.id === user.id);

      if (
        user.role === UserRole.SUPER_ADMIN &&
        existingSuperAdmin &&
        existingSuperAdmin.id !== user.id
      ) {
        return {
          ok: false,
          error: 'Only one Super Admin account is permitted in Production360.',
        };
      }
      if (
        existingTarget?.role === UserRole.SUPER_ADMIN &&
        user.role !== UserRole.SUPER_ADMIN
      ) {
        return {
          ok: false,
          error: 'The Super Admin role is unique and cannot be reassigned.',
        };
      }
      if (
        existingTarget?.role === UserRole.SUPER_ADMIN &&
        user.status !== 'Active'
      ) {
        return {
          ok: false,
          error: 'The Super Admin account must remain Active.',
        };
      }

      setData((prev) => ({ ...prev, users: upsertById(prev.users, user) }));
      return { ok: true };
    },
    deleteUser: (id) => {
      if (currentUser?.role !== UserRole.SUPER_ADMIN) {
        return { ok: false, error: 'Only Super Admin can delete users.' };
      }
      const target = data.users.find((u) => u.id === id);
      if (!target) {
        return { ok: false, error: 'User not found.' };
      }
      if (target.role === UserRole.SUPER_ADMIN || target.id === currentUser.id) {
        return {
          ok: false,
          error: 'The Super Admin account cannot be deleted.',
        };
      }
      setData((prev) => ({ ...prev, users: prev.users.filter((u) => u.id !== id) }));
      return { ok: true };
    },
    upsertProduct: (product) =>
      setData((prev) => ({ ...prev, products: upsertById(prev.products, product) })),
    deleteProduct: (id) =>
      setData((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
        boms: prev.boms.filter((b) => b.productId !== id),
      })),
    upsertBom: (bom) =>
      setData((prev) => {
        const nextBoms = upsertById(prev.boms, bom);
        const nextPlans = prev.productionPlans.map((plan) =>
          plan.productId === bom.productId
            ? {
                ...plan,
                bomVersion: bom.version,
                materialStatus: computePlanMaterialStatus(plan, nextBoms, prev.rawMaterials),
              }
            : plan
        );
        return { ...prev, boms: nextBoms, productionPlans: nextPlans };
      }),
    deleteBom: (id) =>
      setData((prev) => ({ ...prev, boms: prev.boms.filter((b) => b.id !== id) })),
    upsertSupplier: (supplier) =>
      setData((prev) => ({ ...prev, suppliers: upsertById(prev.suppliers, supplier) })),
    deleteSupplier: (id) =>
      setData((prev) => ({ ...prev, suppliers: prev.suppliers.filter((s) => s.id !== id) })),
    upsertRawMaterial: (material) => {
      const canModifyInventory =
        currentUser?.role === UserRole.STORE_PROCUREMENT_MANAGER ||
        currentUser?.role === UserRole.SUPER_ADMIN;
      if (!canModifyInventory) {
        return {
          ok: false,
          error:
            'Only authorized Store & Procurement Manager users can add or edit raw materials.',
        };
      }
      setData((prev) => {
        const nextMaterials = upsertById(prev.rawMaterials, material);
        const nextPlans = prev.productionPlans.map((plan) =>
          plan.companyId === material.companyId
            ? {
                ...plan,
                materialStatus: computePlanMaterialStatus(plan, prev.boms, nextMaterials),
              }
            : plan
        );
        return { ...prev, rawMaterials: nextMaterials, productionPlans: nextPlans };
      });
      return { ok: true };
    },
    deleteRawMaterial: (id) => {
      const canModifyInventory =
        currentUser?.role === UserRole.STORE_PROCUREMENT_MANAGER ||
        currentUser?.role === UserRole.SUPER_ADMIN;
      if (!canModifyInventory) {
        return {
          ok: false,
          error:
            'Only authorized Store & Procurement Manager users can delete raw materials.',
        };
      }
      setData((prev) => ({
        ...prev,
        rawMaterials: prev.rawMaterials.filter((m) => m.id !== id),
      }));
      return { ok: true };
    },
    upsertProductionPlan: (plan) =>
      setData((prev) => ({
        ...prev,
        productionPlans: upsertById(prev.productionPlans, plan),
      })),
    deleteProductionPlan: (id) =>
      setData((prev) => ({
        ...prev,
        productionPlans: prev.productionPlans.filter((p) => p.id !== id),
      })),
    upsertWorkOrder: (workOrder) =>
      setData((prev) => ({ ...prev, workOrders: upsertById(prev.workOrders, workOrder) })),
    deleteWorkOrder: (id) =>
      setData((prev) => ({
        ...prev,
        workOrders: prev.workOrders.filter((w) => w.id !== id),
      })),
    upsertShift: (shift) =>
      setData((prev) => ({
        ...prev,
        shifts: upsertById(prev.shifts, shift),
        workOrders: prev.workOrders.map((wo) =>
          wo.shiftId === shift.id &&
          wo.status !== 'Completed' &&
          wo.status !== 'Cancelled'
            ? {
                ...wo,
                shiftName: shift.name,
                assignedOperatorIds: [...shift.assignedOperatorIds],
              }
            : wo
        ),
        users: prev.users.map((u) =>
          u.role === UserRole.OPERATOR && shift.assignedOperatorIds.includes(u.id)
            ? { ...u, assignedShiftId: shift.id }
            : u
        ),
      })),
    deleteShift: (id) =>
      setData((prev) => ({ ...prev, shifts: prev.shifts.filter((s) => s.id !== id) })),
    upsertQualityInspection: (inspection) =>
      setData((prev) => ({
        ...prev,
        qualityInspections: upsertById(prev.qualityInspections, inspection),
      })),
    recordQualityInspection: (inspection) => {
      if (currentUser?.role !== UserRole.QUALITY_MANAGER) {
        return {
          ok: false,
          error:
            'Only authorized Quality Manager / Inspector users can create or approve quality inspections.',
        };
      }
      if (
        inspection.inspectedQty <= 0 ||
        inspection.approvedQty < 0 ||
        inspection.rejectedQty < 0 ||
        inspection.reworkQty < 0
      ) {
        return {
          ok: false,
          error:
            'Inspected Quantity must be greater than zero and quantities cannot be negative.',
        };
      }

      if (inspection.productionEntryId) {
        const entry = data.productionEntries.find(
          (pe) => pe.id === inspection.productionEntryId
        );
        if (!entry) {
          return { ok: false, error: 'Linked production entry not found.' };
        }
        const alreadyInspected = data.qualityInspections
          .filter(
            (q) =>
              q.productionEntryId === inspection.productionEntryId &&
              q.id !== inspection.id
          )
          .reduce((sum, q) => sum + q.inspectedQty, 0);
        const availableAwaiting = Math.max(0, entry.goodQty - alreadyInspected);
        if (inspection.inspectedQty > availableAwaiting) {
          return {
            ok: false,
            error: `Inspected Quantity (${inspection.inspectedQty}) exceeds available quantity awaiting inspection (${availableAwaiting} units remaining on ${entry.entryNumber}).`,
          };
        }
      }

      const isOpenStatus =
        inspection.disposition === 'Pending' ||
        inspection.disposition === 'In Progress';
      const splitTotal =
        inspection.approvedQty + inspection.rejectedQty + inspection.reworkQty;

      if (!isOpenStatus || splitTotal > 0) {
        if (splitTotal !== inspection.inspectedQty) {
          return {
            ok: false,
            error: `Passed (${inspection.approvedQty}) + Rejected (${inspection.rejectedQty}) + Rework (${inspection.reworkQty}) = ${splitTotal}, which must equal Inspected Quantity (${inspection.inspectedQty}).`,
          };
        }
      }

      const existingInsp = data.qualityInspections.find((q) => q.id === inspection.id);
      const normalizedNo = inspection.inspectionNumber.trim().toLowerCase();
      if (
        normalizedNo &&
        data.qualityInspections.some(
          (q) =>
            q.companyId === inspection.companyId &&
            q.id !== inspection.id &&
            q.inspectionNumber.trim().toLowerCase() === normalizedNo
        )
      ) {
        return {
          ok: false,
          error: `Inspection ID "${inspection.inspectionNumber.trim()}" already exists.`,
        };
      }

      const eligible =
        inspection.approvedQty > 0 &&
        (inspection.disposition === 'Passed' ||
          inspection.disposition === 'Partially Passed');

      const now = new Date();
      const effectiveDate = inspection.inspectionDate?.trim().slice(0, 10) || getLocalIsoDate(now);
      const savedInspection: QualityInspection = {
        ...inspection,
        inspectionNumber:
          inspection.inspectionNumber.trim() ||
          getNextInspectionNumber(data.qualityInspections),
        inspectionDate: effectiveDate,
        createdAt:
          inspection.createdAt ??
          existingInsp?.createdAt ??
          `${effectiveDate} ${now.toTimeString().slice(0, 8)}`,
        heldQty: 0,
        eligibleForFinishedGoods: eligible,
      };

      setData((prev) => {
        const nextInspections = sortQualityInspectionsNewestFirst(
          upsertById(prev.qualityInspections, savedInspection)
        );
        const woNumber = savedInspection.workOrderNumber || savedInspection.referenceCode;
        const woInspections = nextInspections.filter(
          (q) => (q.workOrderNumber || q.referenceCode) === woNumber
        );
        const totalApprovedWO = woInspections
          .filter(
            (q) =>
              q.disposition === 'Passed' || q.disposition === 'Partially Passed'
          )
          .reduce((a, q) => a + q.approvedQty, 0);
        const totalRejectedWO = woInspections.reduce((a, q) => a + q.rejectedQty, 0);
        const totalReworkWO = woInspections.reduce((a, q) => a + q.reworkQty, 0);

        const nextWorkOrders = prev.workOrders.map((wo) => {
          if (
            wo.id !== savedInspection.workOrderId &&
            wo.workOrderNumber !== woNumber
          ) {
            return wo;
          }
          const qStatus: WorkOrder['qualityStatus'] =
            totalApprovedWO === 0 && (totalRejectedWO > 0 || totalReworkWO > 0)
              ? 'Hold'
              : totalApprovedWO > 0 && (totalRejectedWO > 0 || totalReworkWO > 0)
              ? 'Partially Approved'
              : totalApprovedWO > 0
              ? 'Approved'
              : 'Pending Inspection';
          return { ...wo, qualityStatus: qStatus };
        });

        let nextFinishedGoods = [...prev.finishedGoods];
        if (woNumber) {
          const existingIdx = nextFinishedGoods.findIndex(
            (fg) => fg.sourceWorkOrderNumber === woNumber
          );
          const matchingProduct = prev.products.find(
            (p) =>
              p.id === savedInspection.productId ||
              p.name === savedInspection.productName
          );
          const matchingWO = nextWorkOrders.find(
            (w) => w.workOrderNumber === woNumber
          );
          const releaseStatus: FinishedGood['releaseStatus'] =
            totalApprovedWO === 0
              ? 'Pending Quality'
              : totalReworkWO > 0
              ? 'Partial Hold'
              : 'Released';
          if (existingIdx >= 0) {
            const existing = nextFinishedGoods[existingIdx];
            nextFinishedGoods[existingIdx] = {
              ...existing,
              producedQty:
                matchingWO?.goodQty ??
                Math.max(
                  existing.producedQty,
                  totalApprovedWO + totalRejectedWO + totalReworkWO
                ),
              qualityApprovedQty: totalApprovedWO,
              heldQty: totalReworkWO,
              rejectedQty: totalRejectedWO,
              availableReleasedQty: totalApprovedWO,
              releaseStatus,
            };
          } else if (totalApprovedWO > 0 && matchingProduct) {
            nextFinishedGoods = [
              {
                id: `fg-${Date.now()}`,
                companyId: savedInspection.companyId,
                plantId: savedInspection.plantId,
                productId: matchingProduct.id,
                productCode: matchingProduct.code,
                productName: matchingProduct.name,
                batchNumber:
                  savedInspection.batchNumber || `BTH-${Date.now().toString().slice(-4)}`,
                sourceWorkOrderNumber: woNumber,
                productionDate: savedInspection.inspectionDate,
                producedQty: matchingWO?.goodQty ?? savedInspection.inspectedQty,
                qualityApprovedQty: totalApprovedWO,
                heldQty: totalReworkWO,
                rejectedQty: totalRejectedWO,
                availableReleasedQty: totalApprovedWO,
                warehouseBin: 'FG-Bay-01',
                releaseStatus,
              },
              ...nextFinishedGoods,
            ];
          }
        }

        return {
          ...prev,
          qualityInspections: nextInspections,
          workOrders: nextWorkOrders,
          finishedGoods: nextFinishedGoods,
        };
      });

      return { ok: true, inspection: savedInspection };
    },
    deleteQualityInspection: (id) =>
      setData((prev) => {
        const target = prev.qualityInspections.find((i) => i.id === id);
        const nextInspections = prev.qualityInspections.filter((i) => i.id !== id);
        const woNumber = target?.workOrderNumber || target?.referenceCode;
        if (!woNumber) {
          return { ...prev, qualityInspections: nextInspections };
        }
        const woInspections = nextInspections.filter(
          (q) => (q.workOrderNumber || q.referenceCode) === woNumber
        );
        const totalApprovedWO = woInspections
          .filter(
            (q) =>
              q.disposition === 'Passed' || q.disposition === 'Partially Passed'
          )
          .reduce((a, q) => a + q.approvedQty, 0);
        const totalRejectedWO = woInspections.reduce((a, q) => a + q.rejectedQty, 0);
        const totalReworkWO = woInspections.reduce((a, q) => a + q.reworkQty, 0);
        const nextWorkOrders = prev.workOrders.map((wo) => {
          if (wo.id !== target?.workOrderId && wo.workOrderNumber !== woNumber) {
            return wo;
          }
          const qStatus: WorkOrder['qualityStatus'] =
            totalApprovedWO === 0 && (totalRejectedWO > 0 || totalReworkWO > 0)
              ? 'Hold'
              : totalApprovedWO > 0 && (totalRejectedWO > 0 || totalReworkWO > 0)
              ? 'Partially Approved'
              : totalApprovedWO > 0
              ? 'Approved'
              : 'Pending Inspection';
          return { ...wo, qualityStatus: qStatus };
        });
        const nextFinishedGoods = prev.finishedGoods
          .map((fg) => {
            if (fg.sourceWorkOrderNumber !== woNumber) return fg;
            if (woInspections.length === 0) return null;
            const releaseStatus: FinishedGood['releaseStatus'] =
              totalApprovedWO === 0
                ? 'Pending Quality'
                : totalReworkWO > 0
                ? 'Partial Hold'
                : 'Released';
            return {
              ...fg,
              qualityApprovedQty: totalApprovedWO,
              heldQty: totalReworkWO,
              rejectedQty: totalRejectedWO,
              availableReleasedQty: totalApprovedWO,
              releaseStatus,
            };
          })
          .filter((fg): fg is FinishedGood => Boolean(fg));
        return {
          ...prev,
          qualityInspections: nextInspections,
          workOrders: nextWorkOrders,
          finishedGoods: nextFinishedGoods,
        };
      }),
    upsertRequest: (request) =>
      setData((prev) => ({
        ...prev,
        requests: sortRequestsNewestFirst(upsertById(prev.requests, request)),
      })),
    saveRequestDraft: (input, submitImmediately = false) => {
      if (!currentUser) {
        return { ok: false, error: 'You must be signed in to raise requests.' };
      }
      if (currentUser.role === UserRole.SUPER_ADMIN) {
        return {
          ok: false,
          error: 'Super Admin has read-only governance oversight across all requests.',
        };
      }
      if (!input.title.trim()) {
        return { ok: false, error: 'Request Title is required.' };
      }
      if (!input.description.trim()) {
        return { ok: false, error: 'Request Description is required.' };
      }
      const selectedMat =
        input.type === 'Material Request' && input.materialId
          ? data.rawMaterials.find((m) => m.id === input.materialId)
          : undefined;
      if (input.type === 'Material Request' && input.materialId && !selectedMat) {
        return {
          ok: false,
          error: 'Selected Raw Material was not found in inventory.',
        };
      }
      if (input.type === 'Material Request' && submitImmediately && !selectedMat) {
        return {
          ok: false,
          error: 'Please select a Raw Material before submitting a Material Request.',
        };
      }

      if (
        input.type === 'Material Request' &&
        (input.requestedQty === undefined ||
          !Number.isFinite(input.requestedQty) ||
          input.requestedQty <= 0)
      ) {
        return {
          ok: false,
          error: 'Requested Quantity must be greater than zero for Material Requests.',
        };
      }
      if (
        input.requestedQty !== undefined &&
        (!Number.isFinite(input.requestedQty) || input.requestedQty <= 0)
      ) {
        return { ok: false, error: 'Requested Quantity must be greater than zero.' };
      }

      const existing = data.requests.find((r) => r.id === input.id);
      if (existing && existing.status !== 'Draft') {
        return {
          ok: false,
          error: `Only Draft requests can be edited. ${existing.requestNumber} is "${existing.status}".`,
        };
      }
      const normalizedReqNo = input.requestNumber.trim().toLowerCase();
      const duplicateReqNo = data.requests.some(
        (r) =>
          r.id !== input.id && r.requestNumber.trim().toLowerCase() === normalizedReqNo
      );
      if (duplicateReqNo) {
        return {
          ok: false,
          error: `Request ID "${input.requestNumber.trim()}" already exists. Duplicate submission prevented.`,
        };
      }

      const nextStatus: RequestStatus = submitImmediately ? 'Submitted' : 'Draft';
      const now = new Date();
      const todayIso = getLocalIsoDate(now);
      const effectiveSubmittedDate = input.submittedDate || existing?.submittedDate || todayIso;
      const nowStamp = `${effectiveSubmittedDate} ${now.toTimeString().slice(0, 5)}`;
      const createdAtStamp =
        existing?.createdAt ??
        input.createdAt ??
        `${effectiveSubmittedDate} ${now.toTimeString().slice(0, 8)}`;

      const historyEvent: RequestHistoryEvent = {
        id: `rh-${Date.now()}`,
        timestamp: getLocalDateTimeStamp(now),
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: submitImmediately
          ? existing
            ? 'Edited & Submitted'
            : 'Submitted'
          : existing
          ? 'Updated Draft'
          : 'Created Draft',
        fromStatus: existing?.status,
        toStatus: nextStatus,
        remarks: input.description.trim(),
      };

      const saved: OperationalRequest = {
        ...input,
        ...(input.type === 'Material Request'
          ? {
              materialId: selectedMat?.id,
              materialCode: selectedMat?.code,
              materialName: selectedMat?.name,
              unit: selectedMat?.baseUnit ?? input.unit,
            }
          : {}),
        title: input.title.trim(),
        description: input.description.trim(),
        comments: input.description.trim(),
        submittedDate: effectiveSubmittedDate,
        createdAt: createdAtStamp || nowStamp,
        ageingHours: existing?.ageingHours ?? 0,
        status: nextStatus,
        history: [...(existing?.history ?? input.history ?? []), historyEvent],
      };

      setData((prev) => ({
        ...prev,
        requests: sortRequestsNewestFirst(upsertById(prev.requests, saved)),
      }));
      return { ok: true, request: saved };
    },
    submitRequest: (requestId) => {
      if (!currentUser) {
        return { ok: false, error: 'You must be signed in to submit requests.' };
      }
      const existing = data.requests.find((r) => r.id === requestId);
      if (!existing) {
        return { ok: false, error: 'Request not found.' };
      }
      if (existing.status !== 'Draft') {
        return { ok: false, error: `Only Draft requests can be submitted.` };
      }
      if (
        existing.requesterId !== currentUser.id &&
        currentUser.role !== UserRole.SUPERVISOR &&
        currentUser.role !== UserRole.PRODUCTION_MANAGER
      ) {
        return { ok: false, error: 'Only the requester or shift lead can submit this draft.' };
      }
      if (existing.type === 'Material Request' && !existing.materialId) {
        return {
          ok: false,
          error:
            'Please edit this draft and select a Raw Material before submitting this Material Request.',
        };
      }
      const nowStamp = getLocalDateTimeStamp();
      const updated: OperationalRequest = {
        ...existing,
        status: 'Submitted',
        history: [
          ...(existing.history ?? []),
          {
            id: `rh-${Date.now()}`,
            timestamp: nowStamp,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'Submitted',
            fromStatus: 'Draft',
            toStatus: 'Submitted',
            remarks: 'Submitted for review & approval.',
          },
        ],
      };
      setData((prev) => ({
        ...prev,
        requests: sortRequestsNewestFirst(upsertById(prev.requests, updated)),
      }));
      return { ok: true, request: updated };
    },
    processRequestAction: ({
      requestId,
      action,
      remarks,
      approvedQty: inputApprovedQty,
      rejectedQty: inputRejectedQty,
    }) => {
      if (!currentUser) {
        return { ok: false, error: 'You must be signed in.' };
      }
      if (currentUser.role === UserRole.SUPER_ADMIN) {
        return {
          ok: false,
          error: 'Super Admin has read-only visibility across all requests.',
        };
      }
      const req = data.requests.find((r) => r.id === requestId);
      if (!req) {
        return { ok: false, error: 'Request not found.' };
      }

      const role = currentUser.role;
      const isMaterialOrPurchase =
        req.type === 'Material Request' || req.type === 'Purchase Request';
      const isProductionReq = req.type === 'Production Request';
      const isQualityReq = req.type === 'Quality Request';

      const canDomainApprove =
        (isMaterialOrPurchase && role === UserRole.STORE_PROCUREMENT_MANAGER) ||
        (isProductionReq && role === UserRole.PRODUCTION_MANAGER) ||
        (isQualityReq && role === UserRole.QUALITY_MANAGER);

      const canSupervisorReview = role === UserRole.SUPERVISOR;
      const isRequester = req.requesterId === currentUser.id;
      const trimmedRemarks = (remarks ?? '').trim();

      let nextStatus: RequestStatus = req.status;
      let actionLabel = '';
      let nextApprovedQty = req.approvedQty;
      let nextRejectedQty = req.rejectedQty;
      let historyRemarks = trimmedRemarks;

      if (action === 'review') {
        if (!canSupervisorReview && !canDomainApprove) {
          return {
            ok: false,
            error: 'Only Supervisors or the assigned domain manager can review requests.',
          };
        }
        if (req.status !== 'Submitted') {
          return {
            ok: false,
            error: 'Only Submitted requests can be reviewed and moved to Pending Approval.',
          };
        }
        nextStatus = 'Pending Approval';
        actionLabel = 'Reviewed & Forwarded';
      } else if (action === 'approve') {
        if (!canDomainApprove) {
          return {
            ok: false,
            error: getApproverRoleRequirementMessage(req.type),
          };
        }
        if (req.status !== 'Submitted' && req.status !== 'Pending Approval') {
          return {
            ok: false,
            error: 'Only Submitted or Pending Approval requests can be approved.',
          };
        }
        nextStatus = 'Approved';
        actionLabel = 'Approved';
        if (req.requestedQty !== undefined) {
          nextApprovedQty = req.requestedQty;
          nextRejectedQty = 0;
        }
      } else if (action === 'partial_approve') {
        if (!canDomainApprove) {
          return {
            ok: false,
            error: getApproverRoleRequirementMessage(req.type),
          };
        }
        if (req.status !== 'Submitted' && req.status !== 'Pending Approval') {
          return {
            ok: false,
            error: 'Only Submitted or Pending Approval requests can be partially approved.',
          };
        }
        if (req.requestedQty !== undefined && req.requestedQty > 0) {
          if (
            inputApprovedQty === undefined ||
            !Number.isFinite(inputApprovedQty) ||
            inputApprovedQty <= 0 ||
            inputApprovedQty > req.requestedQty
          ) {
            return {
              ok: false,
              error: `Approved Quantity must be greater than 0 and cannot exceed Requested Quantity (${req.requestedQty} ${req.unit ?? 'Nos'}).`,
            };
          }
          const roundedApproved = Math.round(inputApprovedQty * 100) / 100;
          const computedRejected =
            inputRejectedQty !== undefined
              ? Math.round(inputRejectedQty * 100) / 100
              : Math.round((req.requestedQty - roundedApproved) * 100) / 100;
          if (
            !Number.isFinite(computedRejected) ||
            computedRejected < 0 ||
            Math.abs(roundedApproved + computedRejected - req.requestedQty) > 0.01
          ) {
            return {
              ok: false,
              error: `Approved (${roundedApproved}) + Remaining (${computedRejected}) must equal Requested Quantity (${req.requestedQty}).`,
            };
          }
          nextApprovedQty = roundedApproved;
          nextRejectedQty = computedRejected;
        }
        if (!trimmedRemarks) {
          return {
            ok: false,
            error: 'Approval Remarks are required when partially approving a request.',
          };
        }
        const isFullViaSplit =
          req.requestedQty !== undefined &&
          nextApprovedQty !== undefined &&
          Math.abs(nextApprovedQty - req.requestedQty) <= 0.0001;
        nextStatus = isFullViaSplit ? 'Approved' : 'Partially Approved';
        actionLabel = isFullViaSplit ? 'Approved' : 'Partially Approved';
        if (nextApprovedQty !== undefined && req.requestedQty !== undefined) {
          const qtyNote = isFullViaSplit
            ? `Approved full quantity (${nextApprovedQty} of ${req.requestedQty} ${req.unit ?? 'Nos'}).`
            : `Approved ${nextApprovedQty} of ${req.requestedQty} ${req.unit ?? 'Nos'} (${nextRejectedQty ?? 0} ${req.unit ?? 'Nos'} remaining unfulfilled).`;
          historyRemarks = trimmedRemarks ? `${qtyNote} ${trimmedRemarks}` : qtyNote;
        }
      } else if (action === 'reject') {
        if (!canDomainApprove) {
          return {
            ok: false,
            error: getApproverRoleRequirementMessage(req.type),
          };
        }
        if (req.status !== 'Submitted' && req.status !== 'Pending Approval') {
          return {
            ok: false,
            error: 'Only Submitted or Pending Approval requests can be rejected.',
          };
        }
        if (!trimmedRemarks) {
          return {
            ok: false,
            error: 'Approval Remarks are required when rejecting a request.',
          };
        }
        nextStatus = 'Rejected';
        actionLabel = 'Rejected';
        if (req.requestedQty !== undefined) {
          nextApprovedQty = 0;
          nextRejectedQty = req.requestedQty;
        }
      } else if (action === 'start_progress') {
        if (!canDomainApprove) {
          return {
            ok: false,
            error: getApproverRoleRequirementMessage(req.type),
          };
        }
        if (req.status !== 'Approved' && req.status !== 'Partially Approved') {
          return {
            ok: false,
            error: 'Only Approved or Partially Approved requests can move to In Progress.',
          };
        }
        nextStatus = 'In Progress';
        actionLabel = 'Started Fulfilment';
      } else if (action === 'complete') {
        if (!canDomainApprove) {
          return {
            ok: false,
            error: getApproverRoleRequirementMessage(req.type),
          };
        }
        if (
          req.status !== 'Approved' &&
          req.status !== 'Partially Approved' &&
          req.status !== 'In Progress'
        ) {
          return {
            ok: false,
            error:
              'Only Approved, Partially Approved, or In Progress requests can be marked Completed.',
          };
        }
        nextStatus = 'Completed';
        actionLabel = 'Completed';
      } else if (action === 'cancel') {
        if (!isRequester && !canDomainApprove) {
          return {
            ok: false,
            error: 'Only the requester or authorized approver can cancel this request.',
          };
        }
        if (
          req.status === 'Completed' ||
          req.status === 'Rejected' ||
          req.status === 'Cancelled'
        ) {
          return {
            ok: false,
            error: `Cannot cancel a request that is already ${req.status}.`,
          };
        }
        nextStatus = 'Cancelled';
        actionLabel = 'Cancelled';
      } else if (action === 'add_remark') {
        if (!canSupervisorReview && !canDomainApprove) {
          return {
            ok: false,
            error: 'Only Supervisors or authorized approvers can add approval remarks.',
          };
        }
        if (!trimmedRemarks) {
          return {
            ok: false,
            error: 'Please enter a remark before saving.',
          };
        }
        nextStatus = req.status;
        actionLabel = 'Approval Remark Added';
      }

      const nowStamp = getLocalDateTimeStamp();
      const shouldUpdateApprovalRemarks =
        action === 'review' ||
        action === 'approve' ||
        action === 'partial_approve' ||
        action === 'reject' ||
        action === 'add_remark';
      const updated: OperationalRequest = {
        ...req,
        status: nextStatus,
        approvedQty: nextApprovedQty,
        rejectedQty: nextRejectedQty,
        approverName:
          action === 'approve' ||
          action === 'partial_approve' ||
          action === 'reject' ||
          action === 'start_progress' ||
          action === 'complete'
            ? currentUser.name
            : req.approverName,
        assignedApproverId:
          action === 'approve' || action === 'partial_approve' || action === 'reject'
            ? currentUser.id
            : req.assignedApproverId,
        approvalRemarks: shouldUpdateApprovalRemarks
          ? historyRemarks || req.approvalRemarks
          : req.approvalRemarks || historyRemarks || undefined,
        rejectionReason:
          nextStatus === 'Rejected' ? trimmedRemarks : req.rejectionReason,
        history: [
          ...(req.history ?? []),
          {
            id: `rh-${Date.now()}`,
            timestamp: nowStamp,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: actionLabel,
            fromStatus: req.status,
            toStatus: nextStatus,
            remarks: historyRemarks || undefined,
          },
        ],
      };

      setData((prev) => ({
        ...prev,
        requests: sortRequestsNewestFirst(upsertById(prev.requests, updated)),
      }));
      return { ok: true, request: updated };
    },
    issueMaterialForRequest: ({
      requestId,
      materialId,
      quantity,
      referenceNumber,
      remarks,
    }) => {
      if (!currentUser) {
        return { ok: false, error: 'You must be signed in.' };
      }
      if (currentUser.role !== UserRole.STORE_PROCUREMENT_MANAGER) {
        return {
          ok: false,
          error:
            'Only authorized Store & Procurement Manager users can issue approved materials.',
        };
      }
      const req = data.requests.find((r) => r.id === requestId);
      if (!req) {
        return { ok: false, error: 'Material request not found.' };
      }
      if (req.type !== 'Material Request') {
        return {
          ok: false,
          error: 'Material issuance is only valid for Material Requests.',
        };
      }
      if (
        req.status !== 'Approved' &&
        req.status !== 'Partially Approved' &&
        req.status !== 'In Progress'
      ) {
        return {
          ok: false,
          error: `Cannot issue material while request status is "${req.status}". Approval is required first.`,
        };
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return { ok: false, error: 'Issue Quantity must be greater than zero.' };
      }

      const approvedCap = req.approvedQty ?? req.requestedQty ?? 0;
      const alreadyIssued = req.issuedQty ?? 0;
      const remainingToIssue = Math.max(
        0,
        Math.round((approvedCap - alreadyIssued) * 100) / 100
      );

      if (approvedCap <= 0 || remainingToIssue <= 0) {
        return {
          ok: false,
          error: 'All approved material quantities for this request have already been issued.',
        };
      }
      if (quantity > remainingToIssue + 0.0001) {
        return {
          ok: false,
          error: `Issue Quantity (${quantity} ${req.unit ?? 'Nos'}) cannot exceed remaining approved quantity (${remainingToIssue} ${req.unit ?? 'Nos'}).`,
        };
      }

      const targetMat = data.rawMaterials.find((m) => m.id === materialId);
      if (!targetMat) {
        return { ok: false, error: 'Please select a valid raw material from inventory.' };
      }
      if (req.materialId && req.materialId !== targetMat.id) {
        return {
          ok: false,
          error: `This request is for ${req.materialCode ? `${req.materialCode} — ` : ''}${req.materialName ?? 'another material'}. Please issue the requested material.`,
        };
      }
      if (targetMat.status !== 'Active') {
        return {
          ok: false,
          error: `Raw material ${targetMat.code} is Inactive and cannot be issued.`,
        };
      }
      if (quantity > targetMat.availableQty + 0.0001) {
        return {
          ok: false,
          error: `Insufficient stock for ${targetMat.name}: requested issue ${quantity} ${targetMat.baseUnit} exceeds available stock (${targetMat.availableQty} ${targetMat.baseUnit}).`,
        };
      }

      const todayIso = getLocalIsoDate();
      const nowStamp = getLocalDateTimeStamp();
      const newIssuedTotal = Math.round((alreadyIssued + quantity) * 100) / 100;
      const remainingAfter = Math.max(
        0,
        Math.round((approvedCap - newIssuedTotal) * 100) / 100
      );
      const nextStatus: RequestStatus =
        remainingAfter <= 0.0001 ? 'Completed' : 'In Progress';
      const actionLabel =
        nextStatus === 'Completed'
          ? 'Material Issued & Completed'
          : 'Partial Material Issued';
      const cleanRemarks = (remarks ?? '').trim();
      const movementRef = referenceNumber?.trim() || req.requestNumber;
      const issueSummary = `Issued ${quantity} ${targetMat.baseUnit} of ${targetMat.name} (${movementRef}).${
        remainingAfter > 0
          ? ` Remaining approved: ${remainingAfter} ${targetMat.baseUnit}.`
          : ' Full approved quantity issued.'
      }${cleanRemarks ? ` ${cleanRemarks}` : ''}`;

      const movement: StockMovement = {
        id: `sm-${Date.now()}`,
        companyId: targetMat.companyId,
        plantId: targetMat.plantId,
        movementNumber: `MOV-${9110 + data.stockMovements.length}`,
        rawMaterialCode: targetMat.code,
        rawMaterialName: targetMat.name,
        movementType: 'Issue',
        quantity,
        unit: targetMat.baseUnit,
        referenceNumber: movementRef,
        performedBy: currentUser.name,
        movementDate: todayIso,
        remarks: `Issued against ${req.requestNumber}${
          req.relatedWorkOrderNumber ? ` (${req.relatedWorkOrderNumber})` : ''
        }${cleanRemarks ? ` · ${cleanRemarks}` : ''}`,
      };

      const updatedReq: OperationalRequest = {
        ...req,
        materialId: req.materialId ?? targetMat.id,
        materialCode: req.materialCode ?? targetMat.code,
        materialName: req.materialName ?? targetMat.name,
        issuedQty: newIssuedTotal,
        lastIssuedDate: todayIso,
        status: nextStatus,
        approvalRemarks: req.approvalRemarks,
        history: [
          ...(req.history ?? []),
          {
            id: `rh-${Date.now()}`,
            timestamp: nowStamp,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: actionLabel,
            fromStatus: req.status,
            toStatus: nextStatus,
            remarks: issueSummary,
          },
        ],
      };

      setData((prev) => {
        const nextMaterials = prev.rawMaterials.map((m) =>
          m.id === targetMat.id
            ? {
                ...m,
                availableQty: Math.max(
                  0,
                  Math.round((m.availableQty - quantity) * 100) / 100
                ),
                issuedQty: Math.round((m.issuedQty + quantity) * 100) / 100,
              }
            : m
        );
        const nextPlans = prev.productionPlans.map((plan) =>
          plan.companyId === targetMat.companyId
            ? {
                ...plan,
                materialStatus: computePlanMaterialStatus(plan, prev.boms, nextMaterials),
              }
            : plan
        );
        return {
          ...prev,
          rawMaterials: nextMaterials,
          productionPlans: nextPlans,
          stockMovements: [movement, ...prev.stockMovements],
          requests: sortRequestsNewestFirst(upsertById(prev.requests, updatedReq)),
        };
      });

      return { ok: true, request: updatedReq };
    },
    deleteRequest: (id) =>
      setData((prev) => ({ ...prev, requests: prev.requests.filter((r) => r.id !== id) })),
    upsertFinishedGood: (fg) =>
      setData((prev) => ({ ...prev, finishedGoods: upsertById(prev.finishedGoods, fg) })),
    deleteFinishedGood: (id) =>
      setData((prev) => ({
        ...prev,
        finishedGoods: prev.finishedGoods.filter((f) => f.id !== id),
      })),
    recordProductionEntry: (entry, options) => {
      const targetWO = data.workOrders.find((wo) => wo.id === entry.workOrderId);
      if (!targetWO) {
        return { ok: false, error: 'Production entry must be linked to a valid work order.' };
      }
      if (targetWO.status !== 'In Progress' && targetWO.status !== 'Ready for Production') {
        return {
          ok: false,
          error: `Work order ${targetWO.workOrderNumber} is "${targetWO.status}". Production entries can only be recorded against an active work order (Ready for Production or In Progress).`,
        };
      }
      if (entry.goodQty < 0 || entry.rejectedQty < 0) {
        return { ok: false, error: 'Quantities cannot be negative.' };
      }
      const sumQty = entry.goodQty + entry.rejectedQty;
      if (entry.producedQty !== undefined) {
        if (entry.producedQty < 0) {
          return { ok: false, error: 'Produced Quantity cannot be negative.' };
        }
        if (entry.producedQty <= 0) {
          return { ok: false, error: 'Produced Quantity must be greater than zero.' };
        }
        if (sumQty !== entry.producedQty) {
          return {
            ok: false,
            error: `Good Quantity (${entry.goodQty}) + Rejected Quantity (${entry.rejectedQty}) = ${sumQty}, which must equal Produced Quantity (${entry.producedQty}).`,
          };
        }
      }
      if (sumQty <= 0) {
        return { ok: false, error: 'Enter at least 1 good or rejected unit.' };
      }
      const nextGoodQty = targetWO.goodQty + entry.goodQty;
      if (nextGoodQty > targetWO.plannedQty && !options?.approveOverrun) {
        return {
          ok: false,
          error: `Produced quantity (${nextGoodQty}) exceeds planned quantity (${targetWO.plannedQty}). Only an authorized Production Manager can approve a planned-quantity overrun adjustment.`,
        };
      }

      const adjustedPlannedQty =
        nextGoodQty > targetWO.plannedQty ? nextGoodQty : targetWO.plannedQty;

      const trimmedEntryNo = entry.entryNumber?.trim();
      if (
        trimmedEntryNo &&
        data.productionEntries.some(
          (pe) =>
            pe.companyId === targetWO.companyId &&
            pe.entryNumber.trim().toLowerCase() === trimmedEntryNo.toLowerCase()
        )
      ) {
        return {
          ok: false,
          error: `Production Entry number "${trimmedEntryNo}" already exists.`,
        };
      }

      const now = new Date();
      const effectiveEntryDate = entry.entryDate?.trim().slice(0, 10) || getLocalIsoDate(now);
      const createdAtStamp =
        entry.createdAt ?? `${effectiveEntryDate} ${now.toTimeString().slice(0, 8)}`;

      const { producedQty: _ignoredProduced, ...restEntry } = entry;
      const newEntry: ProductionEntry = {
        ...restEntry,
        id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        entryNumber: trimmedEntryNo || getNextProductionEntryNumber(data.productionEntries),
        entryDate: effectiveEntryDate,
        createdAt: createdAtStamp,
        productId: entry.productId ?? targetWO.productId,
        totalQty: sumQty,
        reviewStatus: entry.reviewStatus ?? 'Pending Review',
      };
      setData((prev) => ({
        ...prev,
        productionEntries: sortProductionEntriesNewestFirst([
          newEntry,
          ...prev.productionEntries,
        ]),
        workOrders: prev.workOrders.map((wo) => {
          if (wo.id !== entry.workOrderId) return wo;
          const updatedGood = wo.goodQty + entry.goodQty;
          const nextStatus =
            updatedGood >= adjustedPlannedQty
              ? 'Completed'
              : wo.status === 'Ready for Production' || wo.status === 'Approved'
              ? 'In Progress'
              : wo.status;
          return {
            ...wo,
            plannedQty: adjustedPlannedQty,
            goodQty: updatedGood,
            rejectedQty: wo.rejectedQty + entry.rejectedQty,
            status: nextStatus,
          };
        }),
        productionPlans: prev.productionPlans.map((plan) => {
          if (plan.id !== targetWO.planId) return plan;
          const nextProduced = plan.producedQty + entry.goodQty;
          return {
            ...plan,
            producedQty: nextProduced,
            status:
              nextProduced >= plan.plannedQty
                ? 'Completed'
                : plan.status === 'Planned'
                ? 'In Progress'
                : plan.status,
          };
        }),
        shifts: prev.shifts.map((s) =>
          s.id === entry.shiftId
            ? {
                ...s,
                actualGoodUnits: s.actualGoodUnits + entry.goodQty,
                actualRejectedUnits: s.actualRejectedUnits + entry.rejectedQty,
              }
            : s
        ),
      }));
      return { ok: true, entry: newEntry };
    },
    reviewProductionEntry: (entryId, review) => {
      setData((prev) => ({
        ...prev,
        productionEntries: prev.productionEntries.map((pe) =>
          pe.id === entryId
            ? {
                ...pe,
                reviewStatus: review.status,
                reviewedBy: review.reviewedBy,
                reviewedDate: review.reviewedDate,
                reviewRemarks: review.reviewRemarks?.trim() || undefined,
              }
            : pe
        ),
      }));
    },
    recordStockTransaction: (tx) => {
      const canModifyInventory =
        currentUser?.role === UserRole.STORE_PROCUREMENT_MANAGER ||
        currentUser?.role === UserRole.SUPER_ADMIN;
      if (!canModifyInventory) {
        return {
          ok: false,
          error:
            'Only authorized Store & Procurement Manager users can receive, issue, or adjust inventory stock.',
        };
      }
      const target = data.rawMaterials.find((m) => m.id === tx.materialId);
      if (!target) {
        return { ok: false, error: 'Raw material record not found.' };
      }
      if (!Number.isFinite(tx.quantity) || tx.quantity <= 0) {
        return { ok: false, error: 'Transaction quantity must be greater than zero.' };
      }

      if (tx.type === 'Issue' && tx.quantity > target.availableQty) {
        return {
          ok: false,
          error: `Issue quantity (${tx.quantity} ${target.baseUnit}) cannot exceed available stock (${target.availableQty} ${target.baseUnit}).`,
        };
      }

      if (
        tx.type === 'Adjustment' &&
        tx.adjustmentDirection === 'Decrease' &&
        tx.quantity > target.availableQty
      ) {
        return {
          ok: false,
          error: `Adjustment deduction (${tx.quantity} ${target.baseUnit}) would cause negative available stock (${target.availableQty} ${target.baseUnit}).`,
        };
      }

      const delta =
        tx.type === 'Receipt'
          ? tx.quantity
          : tx.type === 'Issue'
          ? -tx.quantity
          : tx.adjustmentDirection === 'Decrease'
          ? -tx.quantity
          : tx.quantity;

      const movement: StockMovement = {
        id: `sm-${Date.now()}`,
        companyId: target.companyId,
        plantId: target.plantId,
        movementNumber: `MOV-${9110 + data.stockMovements.length}`,
        rawMaterialCode: target.code,
        rawMaterialName: target.name,
        movementType: tx.type,
        adjustmentDirection:
          tx.type === 'Adjustment' ? tx.adjustmentDirection : undefined,
        quantity: tx.quantity,
        unit: target.baseUnit,
        referenceNumber: tx.referenceNumber.trim() || `${tx.type.toUpperCase()}-DEMO`,
        performedBy: tx.performedBy,
        movementDate: tx.movementDate || getLocalIsoDate(),
        remarks: tx.remarks?.trim(),
      };

      setData((prev) => {
        const nextMaterials = prev.rawMaterials.map((m) =>
          m.id === tx.materialId
            ? {
                ...m,
                availableQty: Math.max(0, m.availableQty + delta),
                issuedQty:
                  tx.type === 'Issue' ? m.issuedQty + tx.quantity : m.issuedQty,
              }
            : m
        );
        const nextPlans = prev.productionPlans.map((plan) =>
          plan.companyId === target.companyId
            ? {
                ...plan,
                materialStatus: computePlanMaterialStatus(plan, prev.boms, nextMaterials),
              }
            : plan
        );
        return {
          ...prev,
          rawMaterials: nextMaterials,
          productionPlans: nextPlans,
          stockMovements: [movement, ...prev.stockMovements],
        };
      });

      return { ok: true };
    },
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within an AppStateProvider');
  }
  return ctx;
}
