export enum UserRole {
  SUPER_ADMIN = 'Super Admin',
  PRODUCTION_MANAGER = 'Plant / Production Manager',
  SUPERVISOR = 'Supervisor',
  OPERATOR = 'Operator',
  STORE_PROCUREMENT_MANAGER = 'Store & Procurement Manager',
  QUALITY_MANAGER = 'Quality Manager / Inspector',
}

export type ModuleId =
  | 'dashboard'
  | 'company-plants'
  | 'users'
  | 'products'
  | 'suppliers'
  | 'inventory'
  | 'production-planning'
  | 'work-orders'
  | 'shifts'
  | 'production-entries'
  | 'quality'
  | 'requests'
  | 'finished-goods'
  | 'reports';

export type AccessLevel = 'full' | 'limited' | 'view' | 'dash' | 'none';

export type EntityStatus = 'Active' | 'Inactive' | 'On Hold';

export interface Company {
  id: string;
  code: string;
  name: string;
  industry: 'Discrete Manufacturing' | 'Process & Batch' | 'Continuous Manufacturing';
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  gstinDemo: string;
  status: EntityStatus;
}

export interface Plant {
  id: string;
  companyId: string;
  code: string;
  name: string;
  location: string;
  contactPerson: string;
  contactNumber: string;
  departments: string[];
  headCount: number;
  status: EntityStatus;
}

export interface UserProfile {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  companyId: string;
  plantId: string;
  department: 'Administration' | 'Production' | 'Stores' | 'Procurement' | 'Quality';
  assignedShiftId?: string;
  status: 'Active' | 'Inactive';
}

export interface Product {
  id: string;
  companyId: string;
  code: string;
  name: string;
  category: string;
  description: string;
  unit: string;
  standardProductionQty: number;
  standardCostInr: number;
  status: 'Active' | 'Inactive';
}

export interface BOMItem {
  rawMaterialId: string;
  rawMaterialCode: string;
  rawMaterialName: string;
  qtyPerUnit: number;
  unit: string;
  wastagePct: number;
  unitRateInr: number;
}

export interface BOM {
  id: string;
  companyId: string;
  productId: string;
  version: string;
  effectiveDate: string;
  basisQty?: number;
  status: 'Active' | 'Draft';
  items: BOMItem[];
}

export interface Supplier {
  id: string;
  companyId: string;
  code: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  gstNumber: string;
  materialCategories: string[];
  onTimeDeliveryPct: number;
  acceptedMaterialPct: number;
  status: EntityStatus;
}

export interface RawMaterial {
  id: string;
  companyId: string;
  plantId: string;
  code: string;
  name: string;
  category: string;
  baseUnit: string;
  reorderLevel: number;
  unitCostInr: number;
  primarySupplierId: string;
  warehouseLocation: string;
  availableQty: number;
  reservedQty: number;
  issuedQty: number;
  consumedQty: number;
  returnedQty: number;
  damagedQty: number;
  qualityHoldQty: number;
  status: 'Active' | 'Inactive';
}

export type PlanStatus = 'Draft' | 'Planned' | 'In Progress' | 'At Risk' | 'Completed';

export interface ProductionPlan {
  id: string;
  companyId: string;
  plantId: string;
  planNumber: string;
  planName: string;
  productId: string;
  productName: string;
  bomVersion: string;
  plannedQty: number;
  producedQty: number;
  startDate: string;
  targetDate: string;
  priority: 'High' | 'Medium' | 'Low';
  materialStatus: 'Ready' | 'Shortage Detected';
  status: PlanStatus;
}

export type WorkOrderStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Ready for Production'
  | 'In Progress'
  | 'On Hold'
  | 'Completed'
  | 'Cancelled';

export interface WorkOrder {
  id: string;
  companyId: string;
  plantId: string;
  workOrderNumber: string;
  planId: string;
  planNumber: string;
  productId: string;
  productName: string;
  plannedQty: number;
  goodQty: number;
  rejectedQty: number;
  startDate: string;
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low';
  supervisorId: string;
  supervisorName: string;
  shiftId: string;
  shiftName: string;
  assignedOperatorIds: string[];
  qualityStatus: 'Pending Inspection' | 'Partially Approved' | 'Approved' | 'Hold';
  delayReason?: string;
  notes?: string;
  status: WorkOrderStatus;
}

export interface Shift {
  id: string;
  companyId: string;
  plantId: string;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  supervisorId: string;
  supervisorName: string;
  assignedOperatorIds: string[];
  assignedOperatorCount: number;
  targetUnits: number;
  actualGoodUnits: number;
  actualRejectedUnits: number;
  handoverNotes: string;
  status: 'Active' | 'Completed' | 'Upcoming';
}

export type ProductionEntryReviewStatus = 'Pending Review' | 'Reviewed' | 'Flagged';

export interface ProductionEntry {
  id: string;
  entryNumber: string;
  companyId: string;
  plantId: string;
  workOrderId: string;
  workOrderNumber: string;
  productId?: string;
  productName: string;
  shiftId: string;
  shiftName: string;
  operatorId: string;
  operatorName: string;
  entryDate: string;
  createdAt?: string;
  goodQty: number;
  rejectedQty: number;
  totalQty: number;
  remarks: string;
  reviewStatus: ProductionEntryReviewStatus;
  reviewedBy?: string;
  reviewedDate?: string;
  reviewRemarks?: string;
}

export type InspectionType = 'Incoming' | 'In-Process' | 'Final';
export type InspectionDisposition =
  | 'Pending'
  | 'In Progress'
  | 'Passed'
  | 'Partially Passed'
  | 'Rejected'
  | 'Rework Required';

export interface QualityChecklistItem {
  id: string;
  criterion: string;
  result: 'Pass' | 'Fail' | 'N/A';
  notes?: string;
}

export interface QualityInspection {
  id: string;
  companyId: string;
  plantId: string;
  inspectionNumber: string;
  type: InspectionType;
  workOrderId?: string;
  workOrderNumber?: string;
  productionEntryId?: string;
  productionEntryNumber?: string;
  referenceCode: string;
  batchNumber: string;
  productId?: string;
  productName: string;
  inspectedQty: number;
  approvedQty: number;
  heldQty: number;
  reworkQty: number;
  rejectedQty: number;
  defectCategory: string;
  defectDescription?: string;
  inspectorId?: string;
  inspectorName: string;
  inspectionDate: string;
  createdAt?: string;
  disposition: InspectionDisposition;
  checklistResults?: QualityChecklistItem[];
  eligibleForFinishedGoods?: boolean;
  remarks: string;
}

export type RequestType =
  | 'Material Request'
  | 'Purchase Request'
  | 'Production Request'
  | 'Quality Request';

export type RequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'Pending Approval'
  | 'Approved'
  | 'Partially Approved'
  | 'Rejected'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export interface RequestHistoryEvent {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  fromStatus?: RequestStatus;
  toStatus: RequestStatus;
  remarks?: string;
}

export interface OperationalRequest {
  id: string;
  companyId: string;
  plantId: string;
  requestNumber: string;
  type: RequestType;
  title: string;
  description: string;
  requesterId: string;
  requesterName: string;
  requesterRole: UserRole;
  relatedWorkOrderId?: string;
  relatedWorkOrderNumber?: string;
  materialId?: string;
  materialCode?: string;
  materialName?: string;
  requestedQty?: number;
  approvedQty?: number;
  rejectedQty?: number;
  issuedQty?: number;
  lastIssuedDate?: string;
  unit?: string;
  priority: 'High' | 'Medium' | 'Low';
  submittedDate: string;
  createdAt?: string;
  ageingHours: number;
  assignedApproverId?: string;
  approverName?: string;
  assignedApproverRole?: UserRole;
  status: RequestStatus;
  approvalRemarks?: string;
  rejectionReason?: string;
  comments: string;
  history: RequestHistoryEvent[];
}

export interface FinishedGood {
  id: string;
  companyId: string;
  plantId: string;
  productId: string;
  productCode: string;
  productName: string;
  batchNumber: string;
  sourceWorkOrderNumber: string;
  productionDate: string;
  producedQty: number;
  qualityApprovedQty: number;
  heldQty: number;
  rejectedQty: number;
  availableReleasedQty: number;
  warehouseBin: string;
  releaseStatus: 'Released' | 'Partial Hold' | 'Pending Quality';
}

export interface PurchaseRequest {
  id: string;
  companyId: string;
  plantId: string;
  prNumber: string;
  rawMaterialCode: string;
  rawMaterialName: string;
  requestedQty: number;
  unit: string;
  supplierName: string;
  estimatedCostInr: number;
  requestDate: string;
  status: 'Pending' | 'Approved' | 'Ordered' | 'Received';
}

export interface StockMovement {
  id: string;
  companyId: string;
  plantId: string;
  movementNumber: string;
  rawMaterialCode: string;
  rawMaterialName: string;
  movementType: 'Receipt' | 'Reservation' | 'Issue' | 'Return' | 'Adjustment';
  adjustmentDirection?: 'Increase' | 'Decrease';
  quantity: number;
  unit: string;
  referenceNumber: string;
  performedBy: string;
  movementDate: string;
  remarks?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  targetRoute: string;
  timestampLabel: string;
}
