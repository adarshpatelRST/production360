import React, { useMemo, useState } from 'react';
import {
  Building2,
  Factory,
  Plus,
  Power,
  PowerOff,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { Company, EntityStatus, Plant, UserRole } from '../../types';
import { formatNumber } from '../../utils/formatters';
import { isValidEmail, isValidPhone } from '../../utils/validation';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const CompanyPlantPage: React.FC = () => {
  const {
    data,
    currentUser,
    upsertCompany,
    deleteCompany,
    upsertPlant,
    deletePlant,
  } = useAppState();

  // Only Super Admin can manage companies and plants
  const isSuperAdmin = currentUser?.role === UserRole.SUPER_ADMIN;

  const [activeTab, setActiveTab] = useState<'companies' | 'plants'>('companies');
  const [viewingPlant, setViewingPlant] = useState<Plant | null>(null);
  const [viewingCompany, setViewingCompany] = useState<Company | null>(null);

  const [statusToggleTarget, setStatusToggleTarget] = useState<{
    kind: 'company' | 'plant';
    record: Company | Plant;
    nextStatus: EntityStatus;
  } | null>(null);

  const [deletingItem, setDeletingItem] = useState<{
    kind: 'plant' | 'company';
    id: string;
    name: string;
  } | null>(null);

  const getEmptyCompanyForm = () => ({
    id: '',
    code: '',
    name: '',
    industry: 'Discrete Manufacturing' as Company['industry'],
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    status: 'Active' as EntityStatus,
  });

  const getEmptyPlantForm = () => ({
    id: '',
    companyId: '',
    code: '',
    name: '',
    location: '',
    contactPerson: '',
    contactNumber: '',
    departments: '',
    headCount: 0,
    status: 'Active' as EntityStatus,
  });

  // Company form state & validation errors
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [companyErrors, setCompanyErrors] = useState<Record<string, string>>({});
  const [companyForm, setCompanyForm] = useState(getEmptyCompanyForm);

  // Plant form state & validation errors
  const [plantModalOpen, setPlantModalOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState<Plant | null>(null);
  const [plantErrors, setPlantErrors] = useState<Record<string, string>>({});
  const [plantForm, setPlantForm] = useState(getEmptyPlantForm);

  // --- Company Handlers ---
  const closeCompanyModal = () => {
    setCompanyModalOpen(false);
    setEditingCompany(null);
    setCompanyErrors({});
    setCompanyForm(getEmptyCompanyForm());
  };

  const openAddCompany = () => {
    setEditingCompany(null);
    setCompanyErrors({});
    setCompanyForm({
      ...getEmptyCompanyForm(),
      id: `comp-${Date.now().toString().slice(-5)}`,
      code: `CMP-${data.companies.length + 1}`,
    });
    setCompanyModalOpen(true);
  };

  const openEditCompany = (c: Company) => {
    setEditingCompany(c);
    setCompanyErrors({});
    setCompanyForm({
      id: c.id,
      code: c.code,
      name: c.name,
      industry: c.industry,
      contactPerson: c.contactPerson,
      email: c.email,
      phone: c.phone,
      address: c.address,
      status: c.status,
    });
    setCompanyModalOpen(true);
  };

  const validateCompany = (): boolean => {
    const errs: Record<string, string> = {};
    if (!companyForm.name.trim()) errs.name = 'Company Name is required.';
    if (!companyForm.code.trim()) errs.code = 'Company Code is required.';
    const duplicateCode = data.companies.some(
      (c) =>
        c.code.trim().toLowerCase() === companyForm.code.trim().toLowerCase() &&
        c.id !== editingCompany?.id
    );
    if (duplicateCode) errs.code = 'Company Code already exists.';
    if (!companyForm.contactPerson.trim())
      errs.contactPerson = 'Contact Person is required.';
    if (!companyForm.email.trim()) {
      errs.email = 'Email is required.';
    } else if (!isValidEmail(companyForm.email)) {
      errs.email = 'Enter a valid email address.';
    }
    if (!companyForm.phone.trim()) {
      errs.phone = 'Phone number is required.';
    } else if (!isValidPhone(companyForm.phone)) {
      errs.phone = 'Enter a valid phone number (8–15 digits).';
    }
    if (!companyForm.address.trim()) errs.address = 'Address is required.';

    setCompanyErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !validateCompany()) return;

    const parts = companyForm.address.split(',').map((s) => s.trim());
    upsertCompany({
      id: editingCompany?.id ?? companyForm.id,
      code: companyForm.code.trim().toUpperCase(),
      name: companyForm.name.trim(),
      industry: companyForm.industry,
      contactPerson: companyForm.contactPerson.trim(),
      email: companyForm.email.trim(),
      phone: companyForm.phone.trim(),
      address: companyForm.address.trim(),
      city: parts[parts.length - 2] || editingCompany?.city || 'Indore',
      state: parts[parts.length - 1] || editingCompany?.state || 'India',
      gstinDemo: editingCompany?.gstinDemo ?? '23AAACB0000A1Z5',
      status: companyForm.status,
    });
    closeCompanyModal();
  };

  // --- Plant Handlers ---
  const closePlantModal = () => {
    setPlantModalOpen(false);
    setEditingPlant(null);
    setPlantErrors({});
    setPlantForm(getEmptyPlantForm());
  };

  const openAddPlant = () => {
    setEditingPlant(null);
    setPlantErrors({});
    setPlantForm({
      ...getEmptyPlantForm(),
      id: `plant-${Date.now().toString().slice(-5)}`,
      code: `PLT-${data.plants.length + 1}`,
      departments: 'Production, Stores, Quality, Administration',
      headCount: 65,
    });
    setPlantModalOpen(true);
  };

  const openEditPlant = (p: Plant) => {
    setEditingPlant(p);
    setPlantErrors({});
    setPlantForm({
      id: p.id,
      companyId: p.companyId,
      code: p.code,
      name: p.name,
      location: p.location,
      contactPerson: p.contactPerson,
      contactNumber: p.contactNumber,
      departments: p.departments.join(', '),
      headCount: p.headCount,
      status: p.status,
    });
    setPlantModalOpen(true);
  };

  const validatePlant = (): boolean => {
    const errs: Record<string, string> = {};
    if (!plantForm.companyId) errs.companyId = 'Parent Company is required.';
    if (!plantForm.name.trim()) errs.name = 'Plant Name is required.';
    if (!plantForm.code.trim()) errs.code = 'Plant Code is required.';
    const duplicateCode = data.plants.some(
      (p) =>
        p.code.trim().toLowerCase() === plantForm.code.trim().toLowerCase() &&
        p.id !== editingPlant?.id
    );
    if (duplicateCode) errs.code = 'Plant Code already exists.';
    if (!plantForm.location.trim()) errs.location = 'Location is required.';
    if (!plantForm.contactPerson.trim())
      errs.contactPerson = 'Contact Person is required.';
    if (!plantForm.contactNumber.trim()) {
      errs.contactNumber = 'Contact Number is required.';
    } else if (!isValidPhone(plantForm.contactNumber)) {
      errs.contactNumber = 'Enter a valid contact number (8–15 digits).';
    }
    setPlantErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const savePlant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !validatePlant()) return;

    upsertPlant({
      id: editingPlant?.id ?? plantForm.id,
      companyId: plantForm.companyId,
      code: plantForm.code.trim().toUpperCase(),
      name: plantForm.name.trim(),
      location: plantForm.location.trim(),
      contactPerson: plantForm.contactPerson.trim(),
      contactNumber: plantForm.contactNumber.trim(),
      departments: plantForm.departments
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean),
      headCount: Math.max(0, Number(plantForm.headCount) || 0),
      status: plantForm.status,
    });
    closePlantModal();
  };

  const handleConfirmStatusToggle = () => {
    if (!statusToggleTarget || !isSuperAdmin) return;
    if (statusToggleTarget.kind === 'company') {
      const comp = statusToggleTarget.record as Company;
      upsertCompany({ ...comp, status: statusToggleTarget.nextStatus });
    } else {
      const plt = statusToggleTarget.record as Plant;
      upsertPlant({ ...plt, status: statusToggleTarget.nextStatus });
    }
  };

  // --- Columns ---
  const companyColumns: DataColumn<Company>[] = [
    {
      key: 'id',
      header: 'Company ID / Code',
      sortable: true,
      sortValue: (c) => c.code,
      render: (c) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{c.code}</div>
          <div className="font-mono text-[11px] text-slate-500">{c.id}</div>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Company Name & Industry',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900">{c.name}</div>
          <div className="text-xs text-slate-500">{c.industry}</div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact Person',
      render: (c) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{c.contactPerson}</div>
          <div className="text-slate-500">{c.email}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (c) => (
        <span className="text-xs tabular-nums text-slate-700 whitespace-nowrap">
          {c.phone}
        </span>
      ),
    },
    {
      key: 'plants',
      header: 'Plants',
      align: 'right',
      render: (c) =>
        formatNumber(data.plants.filter((p) => p.companyId === c.id).length),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (c) => c.status,
      render: (c) => <StatusBadge status={c.status} />,
    },
  ];

  const plantColumns: DataColumn<Plant>[] = [
    {
      key: 'code',
      header: 'Plant ID / Code',
      sortable: true,
      sortValue: (p) => p.code,
      render: (p) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{p.code}</div>
          <div className="font-mono text-[11px] text-slate-500">{p.id}</div>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Plant Name & Location',
      sortable: true,
      sortValue: (p) => p.name,
      render: (p) => (
        <div>
          <div className="font-medium text-slate-900">{p.name}</div>
          <div className="text-xs text-slate-500">{p.location}</div>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      sortable: true,
      sortValue: (p) =>
        data.companies.find((c) => c.id === p.companyId)?.name ?? p.companyId,
      render: (p) => {
        const comp = data.companies.find((c) => c.id === p.companyId);
        return (
          <div className="text-xs">
            <div className="font-medium text-slate-800">{comp?.name ?? '—'}</div>
            <div className="font-mono text-slate-500">{comp?.code ?? ''}</div>
          </div>
        );
      },
    },
    {
      key: 'contact',
      header: 'Plant Contact',
      render: (p) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{p.contactPerson}</div>
          <div className="text-slate-500 tabular-nums">{p.contactNumber}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (p) => p.status,
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  const activeCompanies = data.companies.filter((c) => c.status === 'Active');

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          isSuperAdmin
            ? 'Administration · Full Organization Governance'
            : 'Administration · Read-Only View'
        }
        title="Company & Plant Management"
        description="Manage manufacturing companies, plant locations, contact leads, and operational active status."
        actions={
          isSuperAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={activeTab === 'companies' ? 'primary' : 'outline'}
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={openAddCompany}
              >
                Add Company
              </Button>
              <Button
                variant={activeTab === 'plants' ? 'primary' : 'outline'}
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={openAddPlant}
              >
                Add Plant
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Companies"
          value={data.companies.length}
          detail={`${activeCompanies.length} active · ${
            data.companies.length - activeCompanies.length
          } inactive`}
          icon={<Building2 className="w-4 h-4" />}
        />
        <StatCard
          label="Total Plants"
          value={data.plants.length}
          detail={`${data.plants.filter((p) => p.status === 'Active').length} active facilities`}
          tone="positive"
          icon={<Factory className="w-4 h-4" />}
        />
        <StatCard
          label="Total Plant Workforce"
          value={formatNumber(data.plants.reduce((a, p) => a + p.headCount, 0))}
          detail="Across all manufacturing locations"
          icon={<Users className="w-4 h-4" />}
        />
      </div>

      {/* Segmented tab control */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('companies')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'companies'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Companies ({data.companies.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('plants')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'plants'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Plants ({data.plants.length})
        </button>
      </div>

      {activeTab === 'companies' ? (
        <DataTable
          rows={data.companies}
          columns={companyColumns}
          searchPlaceholder="Search companies by code, name, contact, email, or address..."
          searchPredicate={(c, q) =>
            c.name.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q) ||
            c.id.toLowerCase().includes(q) ||
            c.contactPerson.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q) ||
            c.address.toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'industry',
              label: 'Industry',
              options: [
                { label: 'Discrete Manufacturing', value: 'Discrete Manufacturing' },
                { label: 'Process & Batch', value: 'Process & Batch' },
                { label: 'Continuous Manufacturing', value: 'Continuous Manufacturing' },
              ],
              predicate: (c, val) => c.industry === val,
            },
            {
              key: 'status',
              label: 'Status',
              options: [
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' },
              ],
              predicate: (c, val) => c.status === val,
            },
          ]}
          onView={(c) => setViewingCompany(c)}
          onEdit={isSuperAdmin ? openEditCompany : undefined}
          onDelete={
            isSuperAdmin
              ? (c) => setDeletingItem({ kind: 'company', id: c.id, name: c.name })
              : undefined
          }
          renderExtraActions={
            isSuperAdmin
              ? (c) => {
                  const isActive = c.status === 'Active';
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        setStatusToggleTarget({
                          kind: 'company',
                          record: c,
                          nextStatus: isActive ? 'Inactive' : 'Active',
                        })
                      }
                      title={isActive ? 'Deactivate company' : 'Activate company'}
                      aria-label={isActive ? 'Deactivate company' : 'Activate company'}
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
      ) : (
        <DataTable
          rows={data.plants}
          columns={plantColumns}
          searchPlaceholder="Search plants by code, name, location, or contact..."
          searchPredicate={(p, q) =>
            p.name.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q) ||
            p.location.toLowerCase().includes(q) ||
            p.contactPerson.toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'companyId',
              label: 'Company',
              options: data.companies.map((c) => ({ label: c.name, value: c.id })),
              predicate: (p, val) => p.companyId === val,
            },
            {
              key: 'status',
              label: 'Status',
              options: [
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' },
              ],
              predicate: (p, val) => p.status === val,
            },
          ]}
          onView={(p) => setViewingPlant(p)}
          onEdit={isSuperAdmin ? openEditPlant : undefined}
          onDelete={
            isSuperAdmin
              ? (p) => setDeletingItem({ kind: 'plant', id: p.id, name: p.name })
              : undefined
          }
          renderExtraActions={
            isSuperAdmin
              ? (p) => {
                  const isActive = p.status === 'Active';
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        setStatusToggleTarget({
                          kind: 'plant',
                          record: p,
                          nextStatus: isActive ? 'Inactive' : 'Active',
                        })
                      }
                      title={isActive ? 'Deactivate plant' : 'Activate plant'}
                      aria-label={isActive ? 'Deactivate plant' : 'Activate plant'}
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

      {/* View Company Drawer */}
      <Drawer
        open={Boolean(viewingCompany)}
        onClose={() => setViewingCompany(null)}
        title={viewingCompany?.name ?? ''}
        subtitle={`${viewingCompany?.id ?? ''} · ${viewingCompany?.code ?? ''}`}
        footer={
          isSuperAdmin && viewingCompany ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewingCompany;
                  setViewingCompany(null);
                  openEditCompany(target);
                }}
              >
                Edit Company
              </Button>
              <Button
                variant={viewingCompany.status === 'Active' ? 'danger' : 'primary'}
                size="sm"
                onClick={() => {
                  const target = viewingCompany;
                  setViewingCompany(null);
                  setStatusToggleTarget({
                    kind: 'company',
                    record: target,
                    nextStatus: target.status === 'Active' ? 'Inactive' : 'Active',
                  });
                }}
              >
                {viewingCompany.status === 'Active' ? 'Deactivate' : 'Activate'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {viewingCompany && (
          <div className="space-y-6">
            <div className="space-y-1">
              <DetailRow label="Company ID" value={viewingCompany.id} />
              <DetailRow label="Company Name" value={viewingCompany.name} />
              <DetailRow label="Company Code" value={viewingCompany.code} />
              <DetailRow label="Industry" value={viewingCompany.industry} />
              <DetailRow label="Contact Person" value={viewingCompany.contactPerson} />
              <DetailRow label="Email" value={viewingCompany.email} />
              <DetailRow label="Phone" value={viewingCompany.phone} />
              <DetailRow label="Address" value={viewingCompany.address} />
              <DetailRow
                label="Status"
                value={<StatusBadge status={viewingCompany.status} />}
              />
            </div>

            <div className="border-t border-slate-200 pt-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Linked Plants (
                {data.plants.filter((p) => p.companyId === viewingCompany.id).length})
              </h3>
              <ul className="divide-y divide-slate-100 text-xs">
                {data.plants
                  .filter((p) => p.companyId === viewingCompany.id)
                  .map((p) => (
                    <li
                      key={p.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="text-slate-500">
                          {p.code} · {p.location}
                        </div>
                      </div>
                      <StatusBadge status={p.status} />
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        )}
      </Drawer>

      {/* View Plant Drawer */}
      <Drawer
        open={Boolean(viewingPlant)}
        onClose={() => setViewingPlant(null)}
        title={viewingPlant?.name ?? ''}
        subtitle={`${viewingPlant?.id ?? ''} · ${viewingPlant?.code ?? ''}`}
        footer={
          isSuperAdmin && viewingPlant ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewingPlant;
                  setViewingPlant(null);
                  openEditPlant(target);
                }}
              >
                Edit Plant
              </Button>
              <Button
                variant={viewingPlant.status === 'Active' ? 'danger' : 'primary'}
                size="sm"
                onClick={() => {
                  const target = viewingPlant;
                  setViewingPlant(null);
                  setStatusToggleTarget({
                    kind: 'plant',
                    record: target,
                    nextStatus: target.status === 'Active' ? 'Inactive' : 'Active',
                  });
                }}
              >
                {viewingPlant.status === 'Active' ? 'Deactivate' : 'Activate'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {viewingPlant && (
          <div className="space-y-1">
            <DetailRow label="Plant ID" value={viewingPlant.id} />
            <DetailRow
              label="Company"
              value={
                data.companies.find((c) => c.id === viewingPlant.companyId)?.name ?? '—'
              }
            />
            <DetailRow label="Plant Name" value={viewingPlant.name} />
            <DetailRow label="Plant Code" value={viewingPlant.code} />
            <DetailRow label="Location" value={viewingPlant.location} />
            <DetailRow label="Contact Person" value={viewingPlant.contactPerson} />
            <DetailRow label="Contact Number" value={viewingPlant.contactNumber} />
            <DetailRow
              label="Assigned Users"
              value={data.users.filter((u) => u.plantId === viewingPlant.id).length}
            />
            <DetailRow
              label="Status"
              value={<StatusBadge status={viewingPlant.status} />}
            />
          </div>
        )}
      </Drawer>

      {/* Add/Edit Company Modal */}
      <Modal
        open={companyModalOpen}
        onClose={closeCompanyModal}
        title={editingCompany ? `Edit Company · ${editingCompany.code}` : 'Add Company'}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeCompanyModal}>
              Cancel
            </Button>
            <Button type="submit" form="company-form" variant="primary" size="sm">
              {editingCompany ? 'Save Changes' : 'Create Company'}
            </Button>
          </>
        }
      >
        <form id="company-form" onSubmit={saveCompany} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company ID
              </label>
              <input
                disabled
                value={companyForm.id}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company Code *
              </label>
              <input
                value={companyForm.code}
                onChange={(e) => setCompanyForm({ ...companyForm, code: e.target.value })}
                placeholder="e.g., BPC-IN"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {companyErrors.code && (
                <p className="text-[11px] text-red-600 mt-1">{companyErrors.code}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={companyForm.status}
                onChange={(e) =>
                  setCompanyForm({
                    ...companyForm,
                    status: e.target.value as EntityStatus,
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
                Company Name *
              </label>
              <input
                value={companyForm.name}
                onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                placeholder="e.g., Narmada Precision Systems Ltd."
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {companyErrors.name && (
                <p className="text-[11px] text-red-600 mt-1">{companyErrors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Industry *
              </label>
              <select
                value={companyForm.industry}
                onChange={(e) =>
                  setCompanyForm({
                    ...companyForm,
                    industry: e.target.value as Company['industry'],
                  })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Discrete Manufacturing">Discrete Manufacturing</option>
                <option value="Process & Batch">Process &amp; Batch</option>
                <option value="Continuous Manufacturing">Continuous Manufacturing</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Person *
              </label>
              <input
                value={companyForm.contactPerson}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, contactPerson: e.target.value })
                }
                placeholder="Full name"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {companyErrors.contactPerson && (
                <p className="text-[11px] text-red-600 mt-1">
                  {companyErrors.contactPerson}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                value={companyForm.email}
                onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                placeholder="contact@company.in"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {companyErrors.email && (
                <p className="text-[11px] text-red-600 mt-1">{companyErrors.email}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone *
              </label>
              <input
                value={companyForm.phone}
                onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                placeholder="+91 731 400 1234"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {companyErrors.phone && (
                <p className="text-[11px] text-red-600 mt-1">{companyErrors.phone}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Address *
            </label>
            <textarea
              rows={2}
              value={companyForm.address}
              onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
              placeholder="Plot / Street, Industrial Area, City, State"
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
            {companyErrors.address && (
              <p className="text-[11px] text-red-600 mt-1">{companyErrors.address}</p>
            )}
          </div>
        </form>
      </Modal>

      {/* Add/Edit Plant Modal */}
      <Modal
        open={plantModalOpen}
        onClose={closePlantModal}
        title={editingPlant ? `Edit Plant · ${editingPlant.code}` : 'Add Manufacturing Plant'}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closePlantModal}>
              Cancel
            </Button>
            <Button type="submit" form="plant-form" variant="primary" size="sm">
              {editingPlant ? 'Save Changes' : 'Create Plant'}
            </Button>
          </>
        }
      >
        <form id="plant-form" onSubmit={savePlant} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plant ID
              </label>
              <input
                disabled
                value={plantForm.id}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plant Code *
              </label>
              <input
                value={plantForm.code}
                onChange={(e) => setPlantForm({ ...plantForm, code: e.target.value })}
                placeholder="e.g., IND-P2"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {plantErrors.code && (
                <p className="text-[11px] text-red-600 mt-1">{plantErrors.code}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={plantForm.status}
                onChange={(e) =>
                  setPlantForm({ ...plantForm, status: e.target.value as EntityStatus })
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
                Company *
              </label>
              <select
                value={plantForm.companyId}
                onChange={(e) =>
                  setPlantForm({ ...plantForm, companyId: e.target.value })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Company</option>
                {data.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
              {plantErrors.companyId && (
                <p className="text-[11px] text-red-600 mt-1">{plantErrors.companyId}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plant Name *
              </label>
              <input
                value={plantForm.name}
                onChange={(e) => setPlantForm({ ...plantForm, name: e.target.value })}
                placeholder="e.g., Dewas Assembly Unit"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {plantErrors.name && (
                <p className="text-[11px] text-red-600 mt-1">{plantErrors.name}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Location *
            </label>
            <input
              value={plantForm.location}
              onChange={(e) => setPlantForm({ ...plantForm, location: e.target.value })}
              placeholder="Industrial Area, City, State"
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
            {plantErrors.location && (
              <p className="text-[11px] text-red-600 mt-1">{plantErrors.location}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Person *
              </label>
              <input
                value={plantForm.contactPerson}
                onChange={(e) =>
                  setPlantForm({ ...plantForm, contactPerson: e.target.value })
                }
                placeholder="Plant lead name"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {plantErrors.contactPerson && (
                <p className="text-[11px] text-red-600 mt-1">
                  {plantErrors.contactPerson}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Number *
              </label>
              <input
                value={plantForm.contactNumber}
                onChange={(e) =>
                  setPlantForm({ ...plantForm, contactNumber: e.target.value })
                }
                placeholder="+91 98260 12345"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {plantErrors.contactNumber && (
                <p className="text-[11px] text-red-600 mt-1">
                  {plantErrors.contactNumber}
                </p>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Activate / Deactivate Confirmation */}
      <ConfirmDialog
        open={Boolean(statusToggleTarget)}
        onClose={() => setStatusToggleTarget(null)}
        onConfirm={handleConfirmStatusToggle}
        title={`${
          statusToggleTarget?.nextStatus === 'Active' ? 'Activate' : 'Deactivate'
        } ${statusToggleTarget?.kind === 'company' ? 'Company' : 'Plant'}?`}
        description={`Set "${statusToggleTarget?.record.name}" status to ${statusToggleTarget?.nextStatus}?`}
        confirmLabel={
          statusToggleTarget?.nextStatus === 'Active' ? 'Activate' : 'Deactivate'
        }
        destructive={statusToggleTarget?.nextStatus === 'Inactive'}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={() => {
          if (!deletingItem) return;
          if (deletingItem.kind === 'plant') deletePlant(deletingItem.id);
          else deleteCompany(deletingItem.id);
        }}
        title={`Delete ${deletingItem?.kind === 'plant' ? 'Plant' : 'Company'}?`}
        description={`Are you sure you want to remove "${deletingItem?.name}" from the demo state?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
