import { AccessLevel, ModuleId, UserRole } from '../types';

export interface NavModuleConfig {
  id: ModuleId;
  label: string;
  path: string;
  group:
    | 'Overview'
    | 'Administration'
    | 'Product & Sourcing'
    | 'Production'
    | 'Quality & Support'
    | 'Output';
  description: string;
  iconName:
    | 'LayoutDashboard'
    | 'Building2'
    | 'Users'
    | 'Package'
    | 'Truck'
    | 'Boxes'
    | 'CalendarRange'
    | 'ClipboardList'
    | 'ClipboardCheck'
    | 'Clock'
    | 'ShieldCheck'
    | 'GitPullRequest'
    | 'PackageCheck'
    | 'BarChart3';
}

export const ALL_MODULES: NavModuleConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    group: 'Overview',
    description: 'Role-specific operational overview, targets, and live alerts.',
    iconName: 'LayoutDashboard',
  },
  {
    id: 'company-plants',
    label: 'Company & Plants',
    path: '/companies-plants',
    group: 'Administration',
    description: 'Organization entities, manufacturing plants, and plant departments.',
    iconName: 'Building2',
  },
  {
    id: 'users',
    label: 'Users',
    path: '/users',
    group: 'Administration',
    description: 'Employee demo profiles, plant assignments, and single-role permissions.',
    iconName: 'Users',
  },
  {
    id: 'products',
    label: 'Products',
    path: '/products',
    group: 'Product & Sourcing',
    description: 'Finished product catalogue and multi-component Bills of Materials (BOM).',
    iconName: 'Package',
  },
  {
    id: 'suppliers',
    label: 'Suppliers',
    path: '/suppliers',
    group: 'Product & Sourcing',
    description: 'Approved material vendors, delivery metrics, and sourcing links.',
    iconName: 'Truck',
  },
  {
    id: 'inventory',
    label: 'Raw Materials & Inventory',
    path: '/inventory',
    group: 'Product & Sourcing',
    description: 'Stock balances across available, reserved, issued, returned, and hold buckets.',
    iconName: 'Boxes',
  },
  {
    id: 'production-planning',
    label: 'Production Planning',
    path: '/production-planning',
    group: 'Production',
    description: 'Demand plans, BOM material readiness checks, and work-order generation.',
    iconName: 'CalendarRange',
  },
  {
    id: 'work-orders',
    label: 'Work Orders',
    path: '/work-orders',
    group: 'Production',
    description: 'Executable work orders tracked by product, shift, supervisor, and operators.',
    iconName: 'ClipboardList',
  },
  {
    id: 'shifts',
    label: 'Shift Management',
    path: '/shifts',
    group: 'Production',
    description: 'Shift schedules, supervisor & operator allocations, and shift status tracking.',
    iconName: 'Clock',
  },
  {
    id: 'production-entries',
    label: 'Production Entry',
    path: '/production-entries',
    group: 'Production',
    description: 'Record shift production quantities, reconcile defects, and review entry logs.',
    iconName: 'ClipboardCheck',
  },
  {
    id: 'quality',
    label: 'Quality Assurance',
    path: '/quality',
    group: 'Quality & Support',
    description: 'Incoming, in-process, and final inspections, defects, and dispositions.',
    iconName: 'ShieldCheck',
  },
  {
    id: 'requests',
    label: 'Requests & Approvals',
    path: '/requests',
    group: 'Quality & Support',
    description: 'Centralized queue for material, purchase, production, and quality requests.',
    iconName: 'GitPullRequest',
  },
  {
    id: 'finished-goods',
    label: 'Finished Goods',
    path: '/finished-goods',
    group: 'Output',
    description: 'Quality-released finished stock ready for dispatch, excluding holds/rejects.',
    iconName: 'PackageCheck',
  },
  {
    id: 'reports',
    label: 'Reports & Analytics',
    path: '/reports',
    group: 'Output',
    description: 'Operational summaries reconciled across plans, inventory, quality, and requests.',
    iconName: 'BarChart3',
  },
];

export const ROLE_MODULE_ACCESS: Record<UserRole, Record<ModuleId, AccessLevel>> = {
  [UserRole.SUPER_ADMIN]: {
    dashboard: 'dash',
    'company-plants': 'full',
    users: 'full',
    products: 'full',
    suppliers: 'full',
    inventory: 'full',
    'production-planning': 'view',
    'work-orders': 'view',
    shifts: 'view',
    'production-entries': 'view',
    quality: 'view',
    requests: 'view',
    'finished-goods': 'view',
    reports: 'full',
  },
  [UserRole.PRODUCTION_MANAGER]: {
    dashboard: 'dash',
    'company-plants': 'view',
    users: 'none',
    products: 'full',
    suppliers: 'none',
    inventory: 'view',
    'production-planning': 'full',
    'work-orders': 'full',
    shifts: 'full',
    'production-entries': 'full',
    quality: 'view',
    requests: 'full',
    'finished-goods': 'full',
    reports: 'full',
  },
  [UserRole.SUPERVISOR]: {
    dashboard: 'dash',
    'company-plants': 'none',
    users: 'none',
    products: 'view',
    suppliers: 'none',
    inventory: 'limited',
    'production-planning': 'view',
    'work-orders': 'limited',
    shifts: 'full',
    'production-entries': 'full',
    quality: 'view',
    requests: 'full',
    'finished-goods': 'view',
    reports: 'full',
  },
  [UserRole.OPERATOR]: {
    dashboard: 'dash',
    'company-plants': 'none',
    users: 'none',
    products: 'view',
    suppliers: 'none',
    inventory: 'limited',
    'production-planning': 'none',
    'work-orders': 'view',
    shifts: 'view',
    'production-entries': 'full',
    quality: 'view',
    requests: 'limited',
    'finished-goods': 'none',
    reports: 'limited',
  },
  [UserRole.STORE_PROCUREMENT_MANAGER]: {
    dashboard: 'dash',
    'company-plants': 'none',
    users: 'none',
    products: 'view',
    suppliers: 'full',
    inventory: 'full',
    'production-planning': 'none',
    'work-orders': 'none',
    shifts: 'none',
    'production-entries': 'none',
    quality: 'view',
    requests: 'full',
    'finished-goods': 'full',
    reports: 'full',
  },
  [UserRole.QUALITY_MANAGER]: {
    dashboard: 'dash',
    'company-plants': 'none',
    users: 'none',
    products: 'view',
    suppliers: 'none',
    inventory: 'view',
    'production-planning': 'none',
    'work-orders': 'view',
    shifts: 'view',
    'production-entries': 'view',
    quality: 'full',
    requests: 'full',
    'finished-goods': 'full',
    reports: 'full',
  },
};

export const ROLE_META: Record<
  UserRole,
  { shortTitle: string; responsibility: string; defaultLandingNote: string }
> = {
  [UserRole.SUPER_ADMIN]: {
    shortTitle: 'Super Admin',
    responsibility: 'Companies, plants, departments, user accounts, and system-wide oversight.',
    defaultLandingNote: 'Organization-wide multi-plant governance view',
  },
  [UserRole.PRODUCTION_MANAGER]: {
    shortTitle: 'Production Manager',
    responsibility: 'Products, BOMs, production plans, work orders, and output performance.',
    defaultLandingNote: 'Plant planning, readiness, and work-order completion view',
  },
  [UserRole.SUPERVISOR]: {
    shortTitle: 'Supervisor',
    responsibility: 'Shift coordination, operator allocation, daily targets, and handover logs.',
    defaultLandingNote: 'Active shift execution and operator coordination view',
  },
  [UserRole.OPERATOR]: {
    shortTitle: 'Operator',
    responsibility: 'Assigned work orders, recording good/rejected units, and raising requests.',
    defaultLandingNote: 'Mobile-ready assigned shift and production entry view',
  },
  [UserRole.STORE_PROCUREMENT_MANAGER]: {
    shortTitle: 'Store & Procurement',
    responsibility: 'Suppliers, raw materials, stock balances, purchase requests, and receipts.',
    defaultLandingNote: 'Stock balances, reorder alerts, and material request queue',
  },
  [UserRole.QUALITY_MANAGER]: {
    shortTitle: 'Quality Inspector',
    responsibility: 'Inspection plans, defect logging, pass/hold/rework/reject dispositions.',
    defaultLandingNote: 'Inspection queue, defect analysis, and release disposition view',
  },
};

export function getModuleAccess(role: UserRole, moduleId: ModuleId): AccessLevel {
  return ROLE_MODULE_ACCESS[role]?.[moduleId] ?? 'none';
}

export function canAccessModule(role: UserRole, moduleId: ModuleId): boolean {
  return getModuleAccess(role, moduleId) !== 'none';
}

export function canManageModule(role: UserRole, moduleId: ModuleId): boolean {
  const access = getModuleAccess(role, moduleId);
  return access === 'full' || access === 'limited';
}

export function getPermittedModules(role: UserRole): NavModuleConfig[] {
  return ALL_MODULES.filter((mod) => canAccessModule(role, mod.id));
}
