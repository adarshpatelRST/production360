import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileEdit,
  GitPullRequest,
  History,
  Pencil,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  OperationalRequest,
  RequestHistoryEvent,
  RequestStatus,
  RequestType,
  UserRole,
} from '../../types';
import { formatDateShort, formatNumber, getLocalIsoDate } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable, TableFilterConfig } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

const REQUEST_TYPES: RequestType[] = [
  'Material Request',
  'Purchase Request',
  'Production Request',
  'Quality Request',
];

const REQUEST_STATUSES: RequestStatus[] = [
  'Draft',
  'Submitted',
  'Pending Approval',
  'Approved',
  'Partially Approved',
  'Rejected',
  'In Progress',
  'Completed',
  'Cancelled',
];

function getRequiredApproverRole(type: RequestType): UserRole {
  switch (type) {
    case 'Material Request':
    case 'Purchase Request':
      return UserRole.STORE_PROCUREMENT_MANAGER;
    case 'Production Request':
      return UserRole.PRODUCTION_MANAGER;
    case 'Quality Request':
      return UserRole.QUALITY_MANAGER;
  }
}

function canRoleProcessType(role: UserRole | undefined, type: RequestType): boolean {
  if (!role) return false;
  if (type === 'Material Request' || type === 'Purchase Request') {
    return role === UserRole.STORE_PROCUREMENT_MANAGER;
  }
  if (type === 'Production Request') {
    return role === UserRole.PRODUCTION_MANAGER;
  }
  if (type === 'Quality Request') {
    return role === UserRole.QUALITY_MANAGER;
  }
  return false;
}

function getRolePermissionSummary(role: UserRole | undefined): string {
  switch (role) {
    case UserRole.OPERATOR:
      return 'Operator Permissions: Raise draft or submitted requests, track status, and cancel your open requests.';
    case UserRole.SUPERVISOR:
      return 'Supervisor Permissions: Raise requests and review plant requests (verify & forward Submitted requests to Pending Approval).';
    case UserRole.STORE_PROCUREMENT_MANAGER:
      return 'Store & Procurement Permissions: Raise requests and approve, reject, or fulfil Material & Purchase requests.';
    case UserRole.PRODUCTION_MANAGER:
      return 'Production Manager Permissions: Raise requests and approve, reject, or complete Production-related requests.';
    case UserRole.QUALITY_MANAGER:
      return 'Quality Manager Permissions: Raise requests and approve, reject, or complete Quality-related requests.';
    case UserRole.SUPER_ADMIN:
      return 'Super Admin Permissions: View-only oversight across all companies, plants, request queues, and approval history.';
    default:
      return '';
  }
}

export const RequestsPage: React.FC = () => {
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    saveRequestDraft,
    submitRequest,
    processRequestAction,
    issueMaterialForRequest,
    deleteRequest,
  } = useAppState();

  const [searchParams, setSearchParams] = useSearchParams();
  const isSuperAdmin = currentUser?.role === UserRole.SUPER_ADMIN;
  const isSupervisor = currentUser?.role === UserRole.SUPERVISOR;
  const isStoreManager = currentUser?.role === UserRole.STORE_PROCUREMENT_MANAGER;
  const canCreateRequest = Boolean(currentUser && !isSuperAdmin);

  const [activeTab, setActiveTab] = useState<
    'all' | 'pending' | 'my-requests' | 'action-queue' | 'history'
  >('all');
  const [viewingReqId, setViewingReqId] = useState<string | null>(null);
  const [deletingReq, setDeletingReq] = useState<OperationalRequest | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<OperationalRequest | null>(null);
  const [isSavingRequest, setIsSavingRequest] = useState(false);

  // Date & Company quick filters (complementing DataTable's Type, Status & Plant filters)
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [adminCompanyFilter, setAdminCompanyFilter] = useState<string>('all');

  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [actionRemarks, setActionRemarks] = useState('');
  const [partialMode, setPartialMode] = useState(false);
  const [partialApprovedQty, setPartialApprovedQty] = useState('');
  const [issueMaterialId, setIssueMaterialId] = useState('');
  const [issueQty, setIssueQty] = useState('');
  const [issueRef, setIssueRef] = useState('');
  const [issueRemarks, setIssueRemarks] = useState('');

  const companyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    data.companies.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [data.companies]);

  const plantNameMap = useMemo(() => {
    const map = new Map<string, string>();
    data.plants.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [data.plants]);

  const getEmptyRequestForm = () => ({
    id: '',
    requestNumber: '',
    type: 'Material Request' as RequestType,
    title: '',
    description: '',
    plantId: '',
    relatedWorkOrderId: '',
    materialId: '',
    requestedQty: '',
    unit: '',
    submittedDate: getLocalIsoDate(),
    priority: 'Medium' as OperationalRequest['priority'],
    assignedApproverId: '',
  });

  const [form, setForm] = useState(getEmptyRequestForm);

  // Base scope visibility sorted newest-first by creation date & time
  const scopedRequests = useMemo(() => {
    const filtered = data.requests.filter((r) => {
      if (isSuperAdmin) {
        if (adminCompanyFilter !== 'all' && r.companyId !== adminCompanyFilter) {
          return false;
        }
      } else {
        if (r.companyId !== selectedCompanyId) return false;
      }
      if (selectedPlantId !== 'all' && r.plantId !== selectedPlantId) return false;
      if (currentUser?.role === UserRole.OPERATOR) {
        return r.requesterId === currentUser.id;
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      const aKey = a.createdAt || a.history?.[0]?.timestamp || `${a.submittedDate} 00:00`;
      const bKey = b.createdAt || b.history?.[0]?.timestamp || `${b.submittedDate} 00:00`;
      const cmp = bKey.localeCompare(aKey);
      if (cmp !== 0) return cmp;
      return b.requestNumber.localeCompare(a.requestNumber);
    });
  }, [
    data.requests,
    isSuperAdmin,
    adminCompanyFilter,
    selectedCompanyId,
    selectedPlantId,
    currentUser,
  ]);

  // Apply explicit Date filter on top of scoped requests
  const dateFilteredRequests = useMemo(() => {
    return scopedRequests.filter((r) => {
      if (dateFrom && r.submittedDate < dateFrom) return false;
      if (dateTo && r.submittedDate > dateTo) return false;
      return true;
    });
  }, [scopedRequests, dateFrom, dateTo]);

  const pendingReviewRequests = useMemo(
    () =>
      dateFilteredRequests.filter(
        (r) => r.status === 'Submitted' || r.status === 'Pending Approval'
      ),
    [dateFilteredRequests]
  );

  const myRequests = useMemo(
    () =>
      currentUser
        ? dateFilteredRequests.filter((r) => r.requesterId === currentUser.id)
        : [],
    [dateFilteredRequests, currentUser]
  );

  // Requests requiring action from current logged-in user
  const actionableRequests = useMemo(() => {
    if (!currentUser || isSuperAdmin) return [];
    return dateFilteredRequests.filter((r) => {
      if (r.status === 'Draft' && r.requesterId === currentUser.id) return true;
      if (isSupervisor && r.status === 'Submitted') return true;
      if (canRoleProcessType(currentUser.role, r.type)) {
        return (
          r.status === 'Submitted' ||
          r.status === 'Pending Approval' ||
          r.status === 'Approved' ||
          r.status === 'Partially Approved' ||
          r.status === 'In Progress'
        );
      }
      return false;
    });
  }, [dateFilteredRequests, currentUser, isSuperAdmin, isSupervisor]);

  // Historical / terminal requests + flattened audit log
  const historicalRequests = useMemo(
    () =>
      dateFilteredRequests.filter(
        (r) =>
          r.status === 'Completed' ||
          r.status === 'Rejected' ||
          r.status === 'Cancelled' ||
          r.status === 'Approved' ||
          r.status === 'Partially Approved'
      ),
    [dateFilteredRequests]
  );

  const auditTimelineRows = useMemo(() => {
    const events: Array<{
      id: string;
      requestId: string;
      requestNumber: string;
      type: RequestType;
      title: string;
      materialCode?: string;
      materialName?: string;
      plantId: string;
      event: RequestHistoryEvent;
    }> = [];
    dateFilteredRequests.forEach((req) => {
      (req.history ?? []).forEach((ev) => {
        events.push({
          id: `${req.id}-${ev.id}`,
          requestId: req.id,
          requestNumber: req.requestNumber,
          type: req.type,
          title: req.title,
          materialCode: req.materialCode,
          materialName: req.materialName,
          plantId: req.plantId,
          event: ev,
        });
      });
    });
    return events.sort((a, b) => b.event.timestamp.localeCompare(a.event.timestamp));
  }, [dateFilteredRequests]);

  const viewingReq = useMemo(
    () => data.requests.find((r) => r.id === viewingReqId) ?? null,
    [data.requests, viewingReqId]
  );

  // Reset transient workflow/partial/issue inputs when switching viewed request
  useEffect(() => {
    setActionError(null);
    setActionRemarks('');
    setPartialMode(false);
    setPartialApprovedQty('');
    setIssueRemarks('');
    setIssueRef(viewingReq?.requestNumber ?? '');
  }, [viewingReq?.id]);

  // Keep issuance defaults synced with open request's approved/issued quantities & selected material
  useEffect(() => {
    if (!viewingReq) return;
    const approvedCap = viewingReq.approvedQty ?? viewingReq.requestedQty ?? 0;
    const remToIssue = Math.max(
      0,
      Math.round((approvedCap - (viewingReq.issuedQty ?? 0)) * 100) / 100
    );
    setIssueQty(remToIssue > 0 ? String(remToIssue) : '');
    if (viewingReq.materialId) {
      setIssueMaterialId(viewingReq.materialId);
    }
  }, [
    viewingReq?.id,
    viewingReq?.approvedQty,
    viewingReq?.issuedQty,
    viewingReq?.materialId,
    viewingReq?.requestedQty,
  ]);

  // Form helpers
  const availableFormPlants = useMemo(
    () => data.plants.filter((p) => p.companyId === selectedCompanyId && p.status === 'Active'),
    [data.plants, selectedCompanyId]
  );

  const availableFormWorkOrders = useMemo(
    () =>
      data.workOrders.filter(
        (w) =>
          w.companyId === selectedCompanyId &&
          (!form.plantId || w.plantId === form.plantId)
      ),
    [data.workOrders, selectedCompanyId, form.plantId]
  );

  const availableFormMaterials = useMemo(() => {
    const companyMaterials = data.rawMaterials.filter(
      (m) => m.companyId === selectedCompanyId && m.status === 'Active'
    );
    const plantMaterials = form.plantId
      ? companyMaterials.filter((m) => m.plantId === form.plantId)
      : companyMaterials;
    const baseList = plantMaterials.length > 0 ? plantMaterials : companyMaterials;
    if (form.materialId && !baseList.some((m) => m.id === form.materialId)) {
      const selected = data.rawMaterials.find((m) => m.id === form.materialId);
      return selected ? [selected, ...baseList] : baseList;
    }
    return baseList;
  }, [data.rawMaterials, selectedCompanyId, form.plantId, form.materialId]);

  const getDefaultApprover = (type: RequestType, companyId: string) => {
    const targetRole = getRequiredApproverRole(type);
    const match =
      data.users.find(
        (u) => u.companyId === companyId && u.role === targetRole && u.status === 'Active'
      ) ??
      data.users.find((u) => u.role === targetRole && u.status === 'Active');
    return match ?? null;
  };

  const potentialApprovers = useMemo(() => {
    const requiredRole = getRequiredApproverRole(form.type);
    return data.users.filter(
      (u) => u.status === 'Active' && u.role === requiredRole
    );
  }, [data.users, form.type]);

  const closeRequestModal = () => {
    setModalOpen(false);
    setEditingDraft(null);
    setFormError(null);
    setForm(getEmptyRequestForm());
  };

  const closeRequestDrawer = () => {
    setViewingReqId(null);
    setActionError(null);
    setActionRemarks('');
    setPartialMode(false);
    setPartialApprovedQty('');
    setIssueMaterialId('');
    setIssueQty('');
    setIssueRef('');
    setIssueRemarks('');
  };

  const openCreateModal = (prefill?: {
    materialId?: string;
    workOrderId?: string;
    qty?: string;
  }) => {
    if (!currentUser || isSuperAdmin) return;
    const preMat = prefill?.materialId
      ? data.rawMaterials.find((m) => m.id === prefill.materialId)
      : undefined;
    const preWo = prefill?.workOrderId
      ? data.workOrders.find((w) => w.id === prefill.workOrderId)
      : undefined;
    const defaultPlantId =
      preWo?.plantId ??
      preMat?.plantId ??
      (selectedPlantId !== 'all'
        ? selectedPlantId
        : availableFormPlants[0]?.id ?? currentUser.plantId);
    const defaultType: RequestType = 'Material Request';
    const defaultApprover = getDefaultApprover(defaultType, selectedCompanyId);
    const preQty = prefill?.qty ?? '';
    const preUnit = preMat?.baseUnit ?? '';
    const autoTitle = preMat
      ? `Issue ${preQty ? `${preQty} ${preUnit} ` : ''}${preMat.name}`
      : '';
    const autoDesc = preMat
      ? `Material request for ${preMat.code} (${preMat.name})${
          preWo ? ` linked to ${preWo.workOrderNumber}` : ''
        }.`
      : '';

    setEditingDraft(null);
    setFormError(null);
    setActionError(null);
    setForm({
      id: '',
      requestNumber: `REQ-${4017 + data.requests.length}`,
      type: defaultType,
      title: autoTitle,
      description: autoDesc,
      plantId: defaultPlantId,
      relatedWorkOrderId: preWo?.id ?? '',
      materialId: preMat?.id ?? '',
      requestedQty: preQty,
      unit: preUnit,
      submittedDate: getLocalIsoDate(),
      priority: 'Medium',
      assignedApproverId: defaultApprover?.id ?? '',
    });
    setModalOpen(true);
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const newMatParam = searchParams.get('newMaterial');
    if (
      tabParam === 'pending' ||
      tabParam === 'all' ||
      tabParam === 'my-requests' ||
      tabParam === 'action-queue' ||
      tabParam === 'history'
    ) {
      setActiveTab(tabParam);
      setSearchParams({}, { replace: true });
    } else if (newMatParam === '1' && canCreateRequest) {
      openCreateModal({
        materialId: searchParams.get('materialId') ?? undefined,
        workOrderId: searchParams.get('workOrderId') ?? undefined,
        qty: searchParams.get('qty') ?? undefined,
      });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, canCreateRequest]);

  const openEditDraftModal = (req: OperationalRequest) => {
    if (req.status !== 'Draft') return;
    const draftMat = req.materialId
      ? data.rawMaterials.find((m) => m.id === req.materialId)
      : undefined;
    setViewingReqId(null);
    setEditingDraft(req);
    setFormError(null);
    setActionError(null);
    setForm({
      id: req.id,
      requestNumber: req.requestNumber,
      type: req.type,
      title: req.title,
      description: req.description || req.comments || '',
      plantId: req.plantId,
      relatedWorkOrderId: req.relatedWorkOrderId ?? '',
      materialId: req.materialId ?? '',
      requestedQty: req.requestedQty !== undefined ? String(req.requestedQty) : '',
      unit:
        req.type === 'Material Request'
          ? draftMat?.baseUnit ?? req.unit ?? ''
          : req.unit ?? 'Nos',
      submittedDate: req.submittedDate || getLocalIsoDate(),
      priority: req.priority,
      assignedApproverId: req.assignedApproverId ?? '',
    });
    setModalOpen(true);
  };

  const handleTypeChange = (nextType: RequestType) => {
    const approver = getDefaultApprover(nextType, selectedCompanyId);
    setFormError(null);
    setForm((prev) => {
      const mat =
        nextType === 'Material Request' && prev.materialId
          ? data.rawMaterials.find((m) => m.id === prev.materialId)
          : undefined;
      return {
        ...prev,
        type: nextType,
        materialId: nextType === 'Material Request' ? prev.materialId : '',
        unit:
          nextType === 'Material Request'
            ? mat?.baseUnit ?? ''
            : prev.unit || 'Nos',
        assignedApproverId: approver?.id ?? '',
      };
    });
  };

  const handleMaterialSelect = (matId: string) => {
    const mat = data.rawMaterials.find((m) => m.id === matId);
    setFormError(null);
    setForm((prev) => ({
      ...prev,
      materialId: matId,
      unit: mat ? mat.baseUnit : '',
      title:
        !prev.title.trim() && mat
          ? `Issue ${prev.requestedQty ? `${prev.requestedQty} ${mat.baseUnit} ` : ''}${mat.name}`
          : prev.title,
    }));
  };

  const handleSaveRequest = (submitImmediately: boolean) => {
    if (!currentUser || isSavingRequest) return;
    setFormError(null);

    if (form.type === 'Material Request' && submitImmediately && !form.materialId) {
      setFormError('Please select a Raw Material before submitting a Material Request.');
      return;
    }

    const parsedQty = form.requestedQty.trim()
      ? Number(form.requestedQty)
      : undefined;
    if (
      form.type === 'Material Request' &&
      (parsedQty === undefined || !Number.isFinite(parsedQty) || parsedQty <= 0)
    ) {
      setFormError('Requested Quantity must be greater than zero for Material Requests.');
      return;
    }
    if (parsedQty !== undefined && (!Number.isFinite(parsedQty) || parsedQty <= 0)) {
      setFormError('Requested Quantity must be greater than zero.');
      return;
    }

    setIsSavingRequest(true);
    try {
      const linkedWO = data.workOrders.find((w) => w.id === form.relatedWorkOrderId);
      const linkedMat =
        form.type === 'Material Request' && form.materialId
          ? data.rawMaterials.find((m) => m.id === form.materialId)
          : undefined;
      const approver =
        data.users.find((u) => u.id === form.assignedApproverId) ??
        getDefaultApprover(form.type, selectedCompanyId);

      const effectiveUnit =
        form.type === 'Material Request'
          ? linkedMat?.baseUnit ?? (form.unit.trim() || undefined)
          : parsedQty !== undefined
          ? form.unit.trim() || 'Nos'
          : undefined;

      const result = saveRequestDraft(
        {
          id: editingDraft?.id ?? `req-${Date.now()}`,
          companyId: editingDraft?.companyId ?? selectedCompanyId,
          plantId: form.plantId || currentUser.plantId,
          requestNumber: form.requestNumber || `REQ-${4017 + data.requests.length}`,
          type: form.type,
          title: form.title,
          description: form.description,
          requesterId: editingDraft?.requesterId ?? currentUser.id,
          requesterName: editingDraft?.requesterName ?? currentUser.name,
          requesterRole: editingDraft?.requesterRole ?? currentUser.role,
          relatedWorkOrderId: linkedWO?.id,
          relatedWorkOrderNumber: linkedWO?.workOrderNumber,
          materialId: linkedMat?.id,
          materialCode: linkedMat?.code,
          materialName: linkedMat?.name,
          requestedQty: parsedQty,
          unit: effectiveUnit,
          priority: form.priority,
          submittedDate: form.submittedDate || getLocalIsoDate(),
          assignedApproverId: approver?.id,
          approverName: approver?.name,
          assignedApproverRole: approver?.role ?? getRequiredApproverRole(form.type),
          status: editingDraft?.status ?? 'Draft',
        },
        submitImmediately
      );

      if (!result.ok) {
        setFormError(result.error ?? 'Unable to save request.');
        return;
      }

      closeRequestModal();
      setActionBanner(
        submitImmediately
          ? `${result.request?.requestNumber} submitted for approval.`
          : `${result.request?.requestNumber} saved as Draft.`
      );
    } finally {
      setIsSavingRequest(false);
    }
  };

  const handleWorkflowAction = (
    req: OperationalRequest,
    action:
      | 'review'
      | 'approve'
      | 'partial_approve'
      | 'reject'
      | 'start_progress'
      | 'complete'
      | 'cancel'
      | 'add_remark'
  ) => {
    setActionError(null);
    let parsedApprovedQty: number | undefined;
    let parsedRejectedQty: number | undefined;

    if (action === 'partial_approve' && req.requestedQty !== undefined && req.requestedQty > 0) {
      const val = Number(partialApprovedQty);
      if (!Number.isFinite(val) || val <= 0 || val > req.requestedQty) {
        setActionError(
          `Enter an Approved Quantity greater than 0 and up to ${req.requestedQty} ${req.unit ?? 'Nos'}.`
        );
        return;
      }
      parsedApprovedQty = Math.round(val * 100) / 100;
      parsedRejectedQty = Math.round((req.requestedQty - parsedApprovedQty) * 100) / 100;
    }

    const res = processRequestAction({
      requestId: req.id,
      action,
      remarks: actionRemarks,
      approvedQty: parsedApprovedQty,
      rejectedQty: parsedRejectedQty,
    });
    if (!res.ok) {
      setActionError(res.error ?? 'Action could not be completed.');
      return;
    }
    if (res.request) {
      const nextCap = res.request.approvedQty ?? res.request.requestedQty ?? 0;
      const nextRem = Math.max(
        0,
        Math.round((nextCap - (res.request.issuedQty ?? 0)) * 100) / 100
      );
      setIssueQty(nextRem > 0 ? String(nextRem) : '');
      if (res.request.materialId) {
        setIssueMaterialId(res.request.materialId);
      }
    }
    setActionRemarks('');
    setPartialMode(false);
    setPartialApprovedQty('');
    setActionBanner(
      `${req.requestNumber} updated to "${res.request?.status}".`
    );
  };

  const handleQuickSubmitDraft = (req: OperationalRequest) => {
    const res = submitRequest(req.id);
    if (!res.ok) {
      setActionError(res.error ?? 'Failed to submit draft.');
      return;
    }
    setActionBanner(`${req.requestNumber} submitted for review & approval.`);
  };

  // Plant options for table filter
  const plantFilterOptions = useMemo(() => {
    const relevantPlants = isSuperAdmin
      ? data.plants
      : data.plants.filter((p) => p.companyId === selectedCompanyId);
    return relevantPlants.map((p) => ({
      label: isSuperAdmin ? `${p.code} — ${p.name}` : p.name,
      value: p.id,
    }));
  }, [data.plants, isSuperAdmin, selectedCompanyId]);

  const tableFilters: TableFilterConfig<OperationalRequest>[] = [
    {
      key: 'type',
      label: 'Type',
      options: REQUEST_TYPES.map((t) => ({ label: t, value: t })),
      predicate: (r, v) => r.type === v,
    },
    {
      key: 'status',
      label: 'Status',
      options: REQUEST_STATUSES.map((s) => ({ label: s, value: s })),
      predicate: (r, v) => r.status === v,
    },
    {
      key: 'plant',
      label: 'Plant',
      options: plantFilterOptions,
      predicate: (r, v) => r.plantId === v,
    },
  ];

  const columns: DataColumn<OperationalRequest>[] = [
    {
      key: 'number',
      header: 'Request ID',
      sortable: true,
      sortValue: (r) => r.requestNumber,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {r.requestNumber}
          </div>
          <div className="text-[11px] text-slate-500">{r.type}</div>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Request Title & Material',
      sortable: true,
      sortValue: (r) => r.title,
      render: (r) => (
        <div className="max-w-xs">
          <div className="font-medium text-slate-900 truncate">{r.title}</div>
          {(r.materialCode || r.materialName) && (
            <div className="text-xs text-slate-700 truncate mt-0.5">
              <span className="font-mono text-[11px] font-semibold text-[#0F2744]">
                {r.materialCode || 'Material'}
              </span>
              {r.materialName ? ` — ${r.materialName}` : ''}
            </div>
          )}
          <div className="text-xs text-slate-500 truncate">
            {r.requesterName} · {r.requesterRole}
            {r.relatedWorkOrderNumber ? ` · ${r.relatedWorkOrderNumber}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'plant',
      header: 'Plant',
      sortable: true,
      sortValue: (r) => plantNameMap.get(r.plantId) ?? r.plantId,
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">
            {plantNameMap.get(r.plantId) ?? r.plantId}
          </div>
          {isSuperAdmin && (
            <div className="text-[11px] text-slate-500">
              {companyNameMap.get(r.companyId) ?? r.companyId}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'Req. / Appr. / Issued',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.requestedQty ?? 0,
      render: (r) => (
        <div className="text-xs tabular-nums">
          <span className="text-slate-800 font-medium">
            {r.requestedQty !== undefined
              ? `${formatNumber(r.requestedQty)} ${r.unit ?? 'Nos'}`
              : '—'}
          </span>
          {r.approvedQty !== undefined && r.status !== 'Rejected' && (
            <div className="text-[11px] text-blue-700">
              Appr: {formatNumber(r.approvedQty)} {r.unit ?? 'Nos'}
              {r.rejectedQty !== undefined && r.rejectedQty > 0
                ? ` · Rem: ${formatNumber(r.rejectedQty)} ${r.unit ?? 'Nos'}`
                : ''}
            </div>
          )}
          {r.issuedQty !== undefined && r.issuedQty > 0 && (
            <div className="text-[11px] text-emerald-700">
              Issued: {formatNumber(r.issuedQty)} {r.unit ?? 'Nos'}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'submittedDate',
      header: 'Request Date',
      sortable: true,
      sortValue: (r) => r.submittedDate,
      render: (r) => (
        <div className="text-xs tabular-nums">
          <div className="text-slate-800">{formatDateShort(r.submittedDate)}</div>
          <div className="text-slate-500">{r.ageingHours}h open</div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      sortValue: (r) => r.priority,
      render: (r) => <StatusBadge status={r.priority} />,
    },
    {
      key: 'approver',
      header: 'Assigned Approver',
      render: (r) => (
        <div className="text-xs">
          <div className="text-slate-800 font-medium">{r.approverName ?? 'Unassigned'}</div>
          <div className="text-[11px] text-slate-500">
            {r.assignedApproverRole ?? getRequiredApproverRole(r.type)}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  // KPI metrics on dateFilteredRequests
  const pendingApprovalCount = pendingReviewRequests.length;
  const approvedInProgressCount = dateFilteredRequests.filter(
    (r) =>
      r.status === 'Approved' ||
      r.status === 'Partially Approved' ||
      r.status === 'In Progress'
  ).length;
  const completedCount = dateFilteredRequests.filter(
    (r) => r.status === 'Completed'
  ).length;
  const draftRejectedCancelledCount = dateFilteredRequests.filter(
    (r) => r.status === 'Draft' || r.status === 'Rejected' || r.status === 'Cancelled'
  ).length;

  const displayedRows =
    activeTab === 'pending'
      ? pendingReviewRequests
      : activeTab === 'my-requests'
      ? myRequests
      : activeTab === 'action-queue'
      ? actionableRequests
      : activeTab === 'history'
      ? historicalRequests
      : dateFilteredRequests;

  // Authorization flags for currently open request in Drawer
  const canDomainApproveViewing = viewingReq
    ? canRoleProcessType(currentUser?.role, viewingReq.type)
    : false;
  const canReviewViewing =
    Boolean(viewingReq) &&
    !isSuperAdmin &&
    (isSupervisor || canDomainApproveViewing) &&
    viewingReq?.status === 'Submitted';
  const canApproveOrRejectViewing =
    Boolean(viewingReq) &&
    canDomainApproveViewing &&
    (viewingReq?.status === 'Submitted' || viewingReq?.status === 'Pending Approval');
  const canStartProgressViewing =
    Boolean(viewingReq) &&
    canDomainApproveViewing &&
    (viewingReq?.status === 'Approved' || viewingReq?.status === 'Partially Approved');
  const canCompleteViewing =
    Boolean(viewingReq) &&
    canDomainApproveViewing &&
    (viewingReq?.status === 'Approved' ||
      viewingReq?.status === 'Partially Approved' ||
      viewingReq?.status === 'In Progress');
  const canCancelViewing =
    Boolean(viewingReq) &&
    !isSuperAdmin &&
    (viewingReq?.requesterId === currentUser?.id || canDomainApproveViewing) &&
    viewingReq?.status !== 'Completed' &&
    viewingReq?.status !== 'Rejected' &&
    viewingReq?.status !== 'Cancelled';
  const canEditDraftViewing =
    Boolean(viewingReq) &&
    !isSuperAdmin &&
    viewingReq?.status === 'Draft' &&
    (viewingReq?.requesterId === currentUser?.id || isSupervisor);

  return (
    <div className="space-y-6">
      <PageHeader
        metaText="Centralized Approval Workflow · Requests & Approvals"
        title="Request & Approval Management"
        description="Raise, review, approve, and track Material, Purchase, Production, and Quality requests with full role-based governance."
        actions={
          canCreateRequest ? (
            <Button
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => openCreateModal()}
            >
              New Request
            </Button>
          ) : undefined
        }
      />

      {/* Role Permission Banner */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0F2744] shrink-0" />
          <span>{getRolePermissionSummary(currentUser?.role)}</span>
        </div>
        {actionBanner && (
          <div className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{actionBanner}</span>
          </div>
        )}
      </div>

      {!viewingReq && actionError && (
        <div className="flex items-center justify-between gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-700 hover:underline font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending Review / Approval"
          value={pendingApprovalCount}
          detail="Submitted & Pending Approval"
          tone={pendingApprovalCount > 0 ? 'warning' : 'positive'}
          icon={<Clock className="w-4 h-4" />}
          onClick={() => setActiveTab('pending')}
          actionLabel="Open pending queue"
        />
        <StatCard
          label="Approved / In Progress"
          value={approvedInProgressCount}
          detail="Full, partial & active fulfilment"
          tone="neutral"
          icon={<Play className="w-4 h-4" />}
          onClick={() => setActiveTab('all')}
          actionLabel="View all requests"
        />
        <StatCard
          label="Completed Requests"
          value={completedCount}
          detail="Fulfilled & closed"
          tone="positive"
          icon={<CheckCircle2 className="w-4 h-4" />}
          onClick={() => setActiveTab('history')}
          actionLabel="View history"
        />
        <StatCard
          label="Drafts, Rejected & Cancelled"
          value={draftRejectedCancelledCount}
          detail={`${dateFilteredRequests.length} total in current filter`}
          icon={<GitPullRequest className="w-4 h-4" />}
        />
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'bg-[#0F2744] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <GitPullRequest className="w-4 h-4" />
            <span>All Requests ({dateFilteredRequests.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'pending'
                ? 'bg-[#0F2744] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Pending Review / Approval ({pendingReviewRequests.length})</span>
          </button>

          {!isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('my-requests')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'my-requests'
                  ? 'bg-[#0F2744] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <User className="w-4 h-4" />
              <span>My Requests ({myRequests.length})</span>
            </button>
          )}

          {!isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('action-queue')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'action-queue'
                  ? 'bg-[#0F2744] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>My Action Queue ({actionableRequests.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'history'
                ? 'bg-[#0F2744] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Request History ({historicalRequests.length})</span>
          </button>
        </div>

        {/* Date Range & Super Admin Company Filter */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isSuperAdmin && (
            <select
              value={adminCompanyFilter}
              onChange={(e) => setAdminCompanyFilter(e.target.value)}
              aria-label="Filter by Company"
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Company: All</option>
              {data.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 h-9">
            <span className="text-slate-500 font-medium">From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Request date from"
              className="text-xs text-slate-800 focus:outline-none"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 h-9">
            <span className="text-slate-500 font-medium">To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Request date to"
              className="text-xs text-slate-800 focus:outline-none"
            />
          </div>
          {(dateFrom || dateTo || (isSuperAdmin && adminCompanyFilter !== 'all')) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setAdminCompanyFilter('all');
              }}
            >
              Reset Dates
            </Button>
          )}
        </div>
      </div>

      {/* Main Requests Table */}
      <DataTable
        rows={displayedRows}
        columns={columns}
        searchPlaceholder="Search by Request ID, title, material, requester, or Work Order..."
        searchPredicate={(r, q) =>
          r.requestNumber.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          (r.materialCode ?? '').toLowerCase().includes(q) ||
          (r.materialName ?? '').toLowerCase().includes(q) ||
          (r.description ?? '').toLowerCase().includes(q) ||
          r.requesterName.toLowerCase().includes(q) ||
          (r.relatedWorkOrderNumber ?? '').toLowerCase().includes(q)
        }
        filters={tableFilters}
        emptyTitle="No requests match the current filters"
        emptyDescription="Try clearing search, type, status, plant, or date filters, or raise a new request."
        onView={(r) => {
          setActionRemarks('');
          setActionError(null);
          setPartialMode(false);
          setPartialApprovedQty('');
          const matchingMat =
            (r.materialId && data.rawMaterials.find((m) => m.id === r.materialId)) ||
            data.rawMaterials.find(
              (m) =>
                m.companyId === r.companyId &&
                m.plantId === r.plantId &&
                m.status === 'Active' &&
                r.title.toLowerCase().includes(m.name.toLowerCase().slice(0, 12))
            ) ||
            data.rawMaterials.find(
              (m) =>
                m.companyId === r.companyId &&
                m.plantId === r.plantId &&
                m.status === 'Active'
            );
          const approvedCap = r.approvedQty ?? r.requestedQty ?? 0;
          const remToIssue = Math.max(0, approvedCap - (r.issuedQty ?? 0));
          setIssueMaterialId(matchingMat?.id ?? '');
          setIssueQty(remToIssue > 0 ? String(remToIssue) : '');
          setIssueRef(r.requestNumber);
          setIssueRemarks('');
          setViewingReqId(r.id);
        }}
        renderExtraActions={(r) => {
          const isOwnDraft =
            r.status === 'Draft' &&
            !isSuperAdmin &&
            (r.requesterId === currentUser?.id || isSupervisor);
          if (!isOwnDraft) return null;
          return (
            <>
              <button
                type="button"
                onClick={() => openEditDraftModal(r)}
                title="Edit draft request"
                aria-label="Edit draft request"
                className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickSubmitDraft(r)}
                title="Submit draft request"
                aria-label="Submit draft request"
                className="p-1.5 rounded-md text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeletingReq(r)}
                title="Delete draft"
                aria-label="Delete draft"
                className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          );
        }}
      />

      {/* Consolidated Approval Audit Log when viewing History Tab */}
      {activeTab === 'history' && (
        <Card
          title="Approval & Status Transition Audit Log"
          subtitle="Chronological history of request submissions, reviews, approvals, rejections, and completions"
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Request ID & Type</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor & Role</th>
                  <th className="px-4 py-3">Transition</th>
                  <th className="px-4 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditTimelineRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      No request history events match the current filters.
                    </td>
                  </tr>
                ) : (
                  auditTimelineRows.slice(0, 20).map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setActionRemarks('');
                        setActionError(null);
                        setViewingReqId(item.requestId);
                      }}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {item.event.timestamp}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {item.requestNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.type}
                          {item.materialCode ? ` · ${item.materialCode}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-900">
                        {item.event.action}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div>{item.event.actorName}</div>
                        <div className="text-[11px] text-slate-500">{item.event.actorRole}</div>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {item.event.fromStatus && (
                            <>
                              <StatusBadge status={item.event.fromStatus} showIcon={false} />
                              <span className="text-slate-400">→</span>
                            </>
                          )}
                          <StatusBadge status={item.event.toStatus} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                        {item.event.remarks || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detail & Approval Workflow Drawer */}
      <Drawer
        open={Boolean(viewingReq)}
        onClose={closeRequestDrawer}
        title={viewingReq ? `${viewingReq.requestNumber} — ${viewingReq.title}` : ''}
        subtitle={viewingReq?.type}
      >
        {viewingReq && (
          <div className="space-y-6">
            {/* Core Request Fields */}
            <div className="space-y-1">
              <DetailRow label="Request ID" value={viewingReq.requestNumber} />
              <DetailRow label="Request Type" value={viewingReq.type} />
              <DetailRow label="Request Title" value={viewingReq.title} />
              {(viewingReq.type === 'Material Request' ||
                viewingReq.materialName ||
                viewingReq.materialCode) && (
                <DetailRow
                  label="Raw Material"
                  value={
                    viewingReq.materialName || viewingReq.materialCode
                      ? `${viewingReq.materialCode ? `${viewingReq.materialCode} — ` : ''}${viewingReq.materialName ?? ''}`
                      : 'Not specified'
                  }
                />
              )}
              <DetailRow
                label="Requested By"
                value={`${viewingReq.requesterName} (${viewingReq.requesterRole})`}
              />
              <DetailRow
                label="Company"
                value={companyNameMap.get(viewingReq.companyId) ?? viewingReq.companyId}
              />
              <DetailRow
                label="Plant"
                value={plantNameMap.get(viewingReq.plantId) ?? viewingReq.plantId}
              />
              <DetailRow
                label="Related Work Order"
                value={viewingReq.relatedWorkOrderNumber ?? 'Not linked'}
              />
              <DetailRow
                label="Requested Quantity"
                value={
                  viewingReq.requestedQty !== undefined
                    ? `${formatNumber(viewingReq.requestedQty)} ${viewingReq.unit ?? 'Nos'}`
                    : '—'
                }
              />
              {viewingReq.approvedQty !== undefined && (
                <DetailRow
                  label="Approved Quantity"
                  value={`${formatNumber(viewingReq.approvedQty)} ${viewingReq.unit ?? 'Nos'}`}
                />
              )}
              {viewingReq.rejectedQty !== undefined && viewingReq.rejectedQty > 0 && (
                <DetailRow
                  label="Remaining / Unfulfilled Qty"
                  value={`${formatNumber(viewingReq.rejectedQty)} ${viewingReq.unit ?? 'Nos'}`}
                />
              )}
              {viewingReq.type === 'Material Request' &&
                (viewingReq.approvedQty !== undefined ||
                  viewingReq.status === 'Approved' ||
                  viewingReq.status === 'Partially Approved' ||
                  viewingReq.status === 'In Progress' ||
                  viewingReq.status === 'Completed') && (
                  <>
                    <DetailRow
                      label="Issued Quantity"
                      value={`${formatNumber(viewingReq.issuedQty ?? 0)} ${viewingReq.unit ?? 'Nos'}`}
                    />
                    <DetailRow
                      label="Remaining Approved to Issue"
                      value={`${formatNumber(
                        Math.max(
                          0,
                          (viewingReq.approvedQty ?? viewingReq.requestedQty ?? 0) -
                            (viewingReq.issuedQty ?? 0)
                        )
                      )} ${viewingReq.unit ?? 'Nos'}`}
                    />
                  </>
                )}
              <DetailRow
                label="Request Date"
                value={formatDateShort(viewingReq.submittedDate)}
              />
              <DetailRow
                label="Priority"
                value={<StatusBadge status={viewingReq.priority} />}
              />
              <DetailRow
                label="Assigned Approver"
                value={
                  viewingReq.approverName
                    ? `${viewingReq.approverName} (${viewingReq.assignedApproverRole ?? getRequiredApproverRole(viewingReq.type)})`
                    : getRequiredApproverRole(viewingReq.type)
                }
              />
              <DetailRow
                label="Status"
                value={<StatusBadge status={viewingReq.status} />}
              />
            </div>

            {/* Description & Remarks */}
            <div className="space-y-3">
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-1">Description</div>
                <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                  {viewingReq.description || viewingReq.comments || 'No description provided.'}
                </div>
              </div>

              {viewingReq.approvalRemarks && (
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-1">
                    Approval Remarks
                  </div>
                  <div
                    className={`text-xs rounded-lg p-3 border ${
                      viewingReq.status === 'Rejected'
                        ? 'bg-red-50 border-red-200 text-red-800'
                        : viewingReq.status === 'Partially Approved'
                        ? 'bg-blue-50 border-blue-200 text-blue-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    {viewingReq.approvalRemarks}
                  </div>
                </div>
              )}
            </div>

            {/* Role-Authorized Workflow Actions */}
            {!isSuperAdmin &&
              (canEditDraftViewing ||
                canReviewViewing ||
                canApproveOrRejectViewing ||
                canStartProgressViewing ||
                canCompleteViewing ||
                canCancelViewing ||
                (isStoreManager &&
                  viewingReq.type === 'Material Request' &&
                  (viewingReq.status === 'Approved' ||
                    viewingReq.status === 'Partially Approved' ||
                    viewingReq.status === 'In Progress'))) && (
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-900">
                    Workflow Actions
                  </div>

                  {actionError && (
                    <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{actionError}</span>
                    </div>
                  )}

                  {/* Issue Approved Material against Material Request (Store & Procurement Manager only) */}
                  {isStoreManager &&
                    viewingReq.type === 'Material Request' &&
                    (viewingReq.status === 'Approved' ||
                      viewingReq.status === 'Partially Approved' ||
                      viewingReq.status === 'In Progress') &&
                    (() => {
                      const approvedCap =
                        viewingReq.approvedQty ?? viewingReq.requestedQty ?? 0;
                      const alreadyIssued = viewingReq.issuedQty ?? 0;
                      const remainingToIssue = Math.max(
                        0,
                        Math.round((approvedCap - alreadyIssued) * 100) / 100
                      );
                      if (remainingToIssue <= 0) return null;
                      const companyMaterials = data.rawMaterials.filter(
                        (m) => m.companyId === viewingReq.companyId && m.status === 'Active'
                      );
                      const plantScoped = companyMaterials.filter(
                        (m) => m.plantId === viewingReq.plantId
                      );
                      const baseIssueMaterials =
                        plantScoped.length > 0 ? plantScoped : companyMaterials;
                      const requestedMat = viewingReq.materialId
                        ? data.rawMaterials.find((m) => m.id === viewingReq.materialId)
                        : undefined;
                      const issueMaterials =
                        requestedMat && !baseIssueMaterials.some((m) => m.id === requestedMat.id)
                          ? [requestedMat, ...baseIssueMaterials]
                          : baseIssueMaterials;
                      const chosenMat =
                        requestedMat ??
                        issueMaterials.find((m) => m.id === issueMaterialId) ??
                        issueMaterials[0];
                      return (
                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              Issue Approved Material
                            </span>
                            <span className="text-[11px] font-medium text-blue-700 tabular-nums">
                              Remaining approved: {formatNumber(remainingToIssue)}{' '}
                              {viewingReq.unit ?? 'Nos'}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="sm:col-span-2">
                              <label className="block font-medium text-slate-700 mb-1">
                                Raw Material *
                              </label>
                              <select
                                value={chosenMat?.id ?? ''}
                                disabled={Boolean(viewingReq.materialId)}
                                onChange={(e) => setIssueMaterialId(e.target.value)}
                                aria-label="Material to issue"
                                className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-700"
                              >
                                {issueMaterials.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.code} — {m.name} (Avail: {formatNumber(m.availableQty)}{' '}
                                    {m.baseUnit})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block font-medium text-slate-700 mb-1">
                                Issue Quantity ({chosenMat?.baseUnit ?? viewingReq.unit ?? 'Nos'}) *
                              </label>
                              <input
                                type="number"
                                min={0.01}
                                step="any"
                                value={issueQty}
                                onChange={(e) => {
                                  setActionError(null);
                                  setIssueQty(e.target.value);
                                }}
                                aria-label="Issue Quantity"
                                className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-lg tabular-nums bg-white"
                              />
                            </div>
                            <div>
                              <label className="block font-medium text-slate-700 mb-1">
                                Issue Reference #
                              </label>
                              <input
                                value={issueRef}
                                onChange={(e) => setIssueRef(e.target.value)}
                                placeholder={viewingReq.requestNumber}
                                className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <input
                                value={issueRemarks}
                                onChange={(e) => setIssueRemarks(e.target.value)}
                                placeholder="Optional issue / store handover remarks..."
                                className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              Available stock:{' '}
                              <strong className="text-slate-800">
                                {chosenMat
                                  ? `${formatNumber(chosenMat.availableQty)} ${chosenMat.baseUnit}`
                                  : '—'}
                              </strong>
                            </span>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setActionError(null);
                                const parsed = Number(issueQty);
                                const res = issueMaterialForRequest({
                                  requestId: viewingReq.id,
                                  materialId: chosenMat?.id ?? '',
                                  quantity: parsed,
                                  referenceNumber: issueRef,
                                  remarks: issueRemarks,
                                });
                                if (!res.ok) {
                                  setActionError(res.error ?? 'Failed to issue material.');
                                  return;
                                }
                                const nextRem = Math.max(
                                  0,
                                  (res.request?.approvedQty ?? res.request?.requestedQty ?? 0) -
                                    (res.request?.issuedQty ?? 0)
                                );
                                setIssueQty(nextRem > 0 ? String(nextRem) : '');
                                setIssueRemarks('');
                                setActionBanner(
                                  `Issued ${formatNumber(parsed)} ${chosenMat?.baseUnit ?? ''} against ${viewingReq.requestNumber}.`
                                );
                              }}
                            >
                              Issue Material
                            </Button>
                          </div>
                        </div>
                      );
                    })()}

                  {canEditDraftViewing && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<FileEdit className="w-3.5 h-3.5" />}
                        onClick={() => openEditDraftModal(viewingReq)}
                      >
                        Edit Draft
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                        onClick={() => handleQuickSubmitDraft(viewingReq)}
                      >
                        Submit Request
                      </Button>
                    </div>
                  )}

                  {(canReviewViewing ||
                    canApproveOrRejectViewing ||
                    canStartProgressViewing ||
                    canCompleteViewing ||
                    canCancelViewing) &&
                    viewingReq.status !== 'Draft' && (
                      <>
                        {canApproveOrRejectViewing && partialMode && (
                          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg space-y-2.5">
                            <div className="text-xs font-semibold text-slate-900">
                              Partial Approval Quantity Split
                            </div>
                            {viewingReq.requestedQty !== undefined &&
                            viewingReq.requestedQty > 0 ? (
                              <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                  <label className="block font-medium text-slate-700 mb-1">
                                    Approved Qty ({viewingReq.unit ?? 'Nos'}) *
                                  </label>
                                  <input
                                    type="number"
                                    min={0.01}
                                    max={viewingReq.requestedQty}
                                    step="any"
                                    aria-label="Partial Approved Quantity"
                                    placeholder={`1 - ${viewingReq.requestedQty}`}
                                    value={partialApprovedQty}
                                    onChange={(e) => {
                                      setActionError(null);
                                      setPartialApprovedQty(e.target.value);
                                    }}
                                    className="w-full h-8 px-2.5 text-sm border border-slate-300 rounded-lg tabular-nums bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block font-medium text-slate-700 mb-1">
                                    Remaining / Unfulfilled Qty
                                  </label>
                                  <input
                                    disabled
                                    aria-label="Remaining Unfulfilled Quantity"
                                    value={
                                      partialApprovedQty !== '' &&
                                      Number.isFinite(Number(partialApprovedQty))
                                        ? String(
                                            Math.max(
                                              0,
                                              Math.round(
                                                (viewingReq.requestedQty -
                                                  Number(partialApprovedQty)) *
                                                  100
                                              ) / 100
                                            )
                                          )
                                        : '—'
                                    }
                                    className="w-full h-8 px-2.5 text-sm border border-slate-200 rounded-lg tabular-nums bg-slate-100 text-slate-600"
                                  />
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-slate-600">
                                Enter approval remarks detailing the partially approved scope.
                              </p>
                            )}
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Approval / Review Remarks{' '}
                            {canApproveOrRejectViewing &&
                              (partialMode
                                ? '(Required for partial approval)'
                                : '(Required if rejecting or partially approving)')}
                          </label>
                          <textarea
                            rows={2}
                            value={actionRemarks}
                            onChange={(e) => setActionRemarks(e.target.value)}
                            placeholder="Enter approval decision, partial quantity justification, or fulfilment remarks..."
                            className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>

                        {canApproveOrRejectViewing && partialMode ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() =>
                                handleWorkflowAction(viewingReq, 'partial_approve')
                              }
                            >
                              Confirm Partial Approval
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setPartialMode(false);
                                setPartialApprovedQty('');
                                setActionError(null);
                              }}
                            >
                              Cancel Partial Approval
                            </Button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            {canReviewViewing && (
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Clock className="w-3.5 h-3.5" />}
                                onClick={() => handleWorkflowAction(viewingReq, 'review')}
                              >
                                Verify & Move to Pending Approval
                              </Button>
                            )}
                            {canApproveOrRejectViewing && (
                              <>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                  onClick={() => handleWorkflowAction(viewingReq, 'approve')}
                                >
                                  Approve Request
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setActionError(null);
                                    setPartialApprovedQty('');
                                    setPartialMode(true);
                                  }}
                                >
                                  Partially Approve
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  leftIcon={<XCircle className="w-3.5 h-3.5" />}
                                  onClick={() => handleWorkflowAction(viewingReq, 'reject')}
                                >
                                  Reject Request
                                </Button>
                              </>
                            )}
                            {canStartProgressViewing && (
                              <Button
                                variant="primary"
                                size="sm"
                                leftIcon={<Play className="w-3.5 h-3.5" />}
                                onClick={() =>
                                  handleWorkflowAction(viewingReq, 'start_progress')
                                }
                              >
                                Start Processing
                              </Button>
                            )}
                            {canCompleteViewing && (
                              <Button
                                variant="primary"
                                size="sm"
                                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                onClick={() => handleWorkflowAction(viewingReq, 'complete')}
                              >
                                Mark Completed
                              </Button>
                            )}
                            {canCancelViewing && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleWorkflowAction(viewingReq, 'cancel')}
                              >
                                Cancel Request
                              </Button>
                            )}
                            {(canReviewViewing || canDomainApproveViewing) && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={!actionRemarks.trim()}
                                onClick={() => handleWorkflowAction(viewingReq, 'add_remark')}
                              >
                                Add Remark
                              </Button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                </div>
              )}

            {/* Governance Note when current role cannot approve this request type */}
            {!isSuperAdmin &&
              (viewingReq.status === 'Submitted' ||
                viewingReq.status === 'Pending Approval' ||
                viewingReq.status === 'Approved' ||
                viewingReq.status === 'Partially Approved' ||
                viewingReq.status === 'In Progress') &&
              !canDomainApproveViewing &&
              !canReviewViewing && (
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  Approval & fulfilment for <span className="font-medium">{viewingReq.type}</span>{' '}
                  is restricted to{' '}
                  <span className="font-medium">{getRequiredApproverRole(viewingReq.type)}</span>.
                </div>
              )}

            {isSuperAdmin && (
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                Super Admin oversight mode: you can inspect all cross-plant requests and full
                approval history. Approval decisions are executed by assigned operational managers.
              </div>
            )}

            {/* Per-Request Approval History Timeline */}
            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-3">
                <History className="w-4 h-4 text-slate-500" />
                <span>Request History ({viewingReq.history?.length ?? 0})</span>
              </div>
              <ol className="space-y-3">
                {(viewingReq.history ?? []).map((ev) => (
                  <li
                    key={ev.id}
                    className="border border-slate-200 rounded-lg p-3 bg-white text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{ev.action}</span>
                      <span className="text-[11px] tabular-nums text-slate-500">
                        {ev.timestamp}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                      <span>
                        {ev.actorName} ({ev.actorRole})
                      </span>
                      <StatusBadge status={ev.toStatus} showIcon={false} />
                    </div>
                    {ev.remarks && (
                      <div className="text-slate-600 bg-slate-50 rounded px-2.5 py-1.5">
                        {ev.remarks}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Drawer>

      {/* Create / Edit Draft Request Modal */}
      <Modal
        open={modalOpen}
        onClose={closeRequestModal}
        title={
          editingDraft
            ? `Edit Draft Request — ${editingDraft.requestNumber}`
            : 'Raise New Request'
        }
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={closeRequestModal}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSavingRequest}
              leftIcon={<FileEdit className="w-3.5 h-3.5" />}
              onClick={() => handleSaveRequest(false)}
            >
              Save as Draft
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isSavingRequest}
              leftIcon={<Send className="w-3.5 h-3.5" />}
              onClick={() => handleSaveRequest(true)}
            >
              Submit Request
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => e.preventDefault()} autoComplete="off" className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Request ID
              </label>
              <input
                value={form.requestNumber}
                onChange={(e) => setForm({ ...form, requestNumber: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-lg bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Request Type *
              </label>
              <select
                value={form.type}
                onChange={(e) => handleTypeChange(e.target.value as RequestType)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {REQUEST_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Priority *
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as OperationalRequest['priority'],
                  })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Request Title *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Issue 150 kg Enamelled Copper Wire for Shift B"
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description *
            </label>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Provide operational context, urgency, specification, or justification..."
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plant *
              </label>
              <select
                value={form.plantId}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    plantId: e.target.value,
                    relatedWorkOrderId: '',
                    materialId: '',
                    unit: prev.type === 'Material Request' ? '' : prev.unit,
                  }))
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {availableFormPlants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Related Work Order (optional)
              </label>
              <select
                value={form.relatedWorkOrderId}
                onChange={(e) => setForm({ ...form, relatedWorkOrderId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">None / General Plant Request</option>
                {availableFormWorkOrders.map((wo) => (
                  <option key={wo.id} value={wo.id}>
                    {wo.workOrderNumber} — {wo.productName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {form.type === 'Material Request' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Raw Material *
              </label>
              <select
                required
                aria-label="Raw Material"
                value={form.materialId}
                onChange={(e) => handleMaterialSelect(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Select Raw Material *</option>
                {availableFormMaterials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} — {m.name} ({m.baseUnit} · Avail: {formatNumber(m.availableQty)}{' '}
                    {m.baseUnit})
                  </option>
                ))}
              </select>
              {form.materialId && (() => {
                const sel = availableFormMaterials.find((m) => m.id === form.materialId);
                return sel ? (
                  <div className="mt-1 text-[11px] text-slate-600">
                    Selected: <span className="font-mono font-semibold">{sel.code}</span> ·{' '}
                    {sel.name} · Unit: <span className="font-semibold">{sel.baseUnit}</span> ·
                    Available:{' '}
                    <span className="font-semibold">
                      {formatNumber(sel.availableQty)} {sel.baseUnit}
                    </span>
                  </div>
                ) : null;
              })()}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Requested Quantity{form.type === 'Material Request' ? ' *' : ''}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={form.requestedQty}
                onChange={(e) => setForm({ ...form, requestedQty: e.target.value })}
                placeholder="e.g., 150"
                className="w-full h-9 px-3 text-sm tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit{form.type === 'Material Request' ? ' (Auto from Material)' : ''}
              </label>
              <input
                aria-label="Unit"
                value={form.unit}
                readOnly={form.type === 'Material Request'}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder={
                  form.type === 'Material Request'
                    ? 'Auto-filled from material'
                    : 'kg, Nos, Set...'
                }
                className={`w-full h-9 px-3 text-sm border rounded-lg ${
                  form.type === 'Material Request'
                    ? 'border-slate-200 bg-slate-50 text-slate-700'
                    : 'border-slate-300 bg-white'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Request Date
              </label>
              <input
                type="date"
                value={form.submittedDate}
                onChange={(e) => setForm({ ...form, submittedDate: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Requested By
              </label>
              <input
                disabled
                value={`${currentUser?.name ?? ''} (${currentUser?.role ?? ''})`}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Approver ({getRequiredApproverRole(form.type)})
              </label>
              <select
                value={form.assignedApproverId}
                onChange={(e) => setForm({ ...form, assignedApproverId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {potentialApprovers.length === 0 ? (
                  <option value="">Default {getRequiredApproverRole(form.type)}</option>
                ) : (
                  potentialApprovers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete Draft Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deletingReq)}
        onClose={() => setDeletingReq(null)}
        onConfirm={() => {
          if (deletingReq) {
            deleteRequest(deletingReq.id);
            if (viewingReqId === deletingReq.id) setViewingReqId(null);
          }
        }}
        title="Delete Draft Request?"
        description={`Remove draft request "${deletingReq?.requestNumber}"? This cannot be undone.`}
        confirmLabel="Delete Draft"
        destructive
      />
    </div>
  );
};
