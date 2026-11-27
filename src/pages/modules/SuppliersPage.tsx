import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Power, PowerOff, Truck } from 'lucide-react';
import { getModuleAccess } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { EntityStatus, Supplier } from '../../types';
import { formatNumber, formatPercent } from '../../utils/formatters';
import { isValidEmail, isValidGstin, isValidPhone } from '../../utils/validation';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const SuppliersPage: React.FC = () => {
  const { data, currentUser, selectedCompanyId, upsertSupplier, deleteSupplier } =
    useAppState();

  const canManage = currentUser
    ? getModuleAccess(currentUser.role, 'suppliers') === 'full'
    : false;

  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null);
  const [deletingSupplier, setDeletingSupplier] = useState<Supplier | null>(null);
  const [statusToggleTarget, setStatusToggleTarget] = useState<{
    supplier: Supplier;
    nextStatus: EntityStatus;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const getEmptySupplierForm = () => ({
    id: '',
    code: '',
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    gstNumber: '',
    materialCategories: '',
    status: 'Active' as EntityStatus,
  });

  const [form, setForm] = useState(getEmptySupplierForm);

  const suppliers = useMemo(
    () => data.suppliers.filter((s) => s.companyId === selectedCompanyId),
    [data.suppliers, selectedCompanyId]
  );

  const suppliedMaterialOptions = useMemo(() => {
    const unique = Array.from(
      new Set(suppliers.flatMap((s) => s.materialCategories))
    );
    return unique.map((cat) => ({ label: cat, value: cat }));
  }, [suppliers]);

  const closeModal = () => {
    setModalOpen(false);
    setEditingSupplier(null);
    setErrors({});
    setForm(getEmptySupplierForm());
  };

  const openAdd = () => {
    setEditingSupplier(null);
    setErrors({});
    setForm({
      ...getEmptySupplierForm(),
      id: `sup-${Date.now().toString().slice(-5)}`,
      code: `SUP-${100 + suppliers.length + 1}`,
    });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditingSupplier(s);
    setErrors({});
    setForm({
      id: s.id,
      code: s.code,
      name: s.name,
      contactPerson: s.contactPerson,
      email: s.email,
      phone: s.phone,
      address: s.address,
      gstNumber: s.gstNumber,
      materialCategories: s.materialCategories.join(', '),
      status: s.status,
    });
    setModalOpen(true);
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.code.trim()) {
      errs.code = 'Supplier Code is required.';
    } else {
      const dupCode = suppliers.some(
        (s) =>
          s.code.trim().toLowerCase() === form.code.trim().toLowerCase() &&
          s.id !== editingSupplier?.id
      );
      if (dupCode) errs.code = 'Supplier Code already exists.';
    }
    if (!form.name.trim()) errs.name = 'Supplier Name is required.';
    if (!form.contactPerson.trim()) errs.contactPerson = 'Contact Person is required.';
    if (!form.email.trim()) {
      errs.email = 'Email is required.';
    } else if (!isValidEmail(form.email)) {
      errs.email = 'Enter a valid email address.';
    }
    if (!form.phone.trim()) {
      errs.phone = 'Phone number is required.';
    } else if (!isValidPhone(form.phone)) {
      errs.phone = 'Enter a valid phone number (8–15 digits).';
    }
    if (!form.address.trim()) errs.address = 'Address is required.';
    if (!form.gstNumber.trim()) {
      errs.gstNumber = 'GST Number is required.';
    } else if (!isValidGstin(form.gstNumber)) {
      errs.gstNumber = 'Enter a valid 15-character GSTIN (e.g., 23AAACN4521G1Z8).';
    }
    const parsedMaterials = form.materialCategories
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    if (parsedMaterials.length === 0) {
      errs.materialCategories = 'Specify at least one supplied material.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !validateForm()) return;

    const addressParts = form.address.split(',').map((p) => p.trim());
    const derivedCity =
      addressParts.length >= 2
        ? `${addressParts[addressParts.length - 2]}, ${addressParts[addressParts.length - 1]
            .split(' ')[0]}`
        : form.address.trim();

    upsertSupplier({
      id: editingSupplier?.id ?? form.id,
      companyId: selectedCompanyId,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      contactPerson: form.contactPerson.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: editingSupplier?.city || derivedCity,
      gstNumber: form.gstNumber.trim().toUpperCase(),
      materialCategories: form.materialCategories
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      onTimeDeliveryPct: editingSupplier?.onTimeDeliveryPct ?? 94.0,
      acceptedMaterialPct: editingSupplier?.acceptedMaterialPct ?? 97.5,
      status: form.status,
    });
    closeModal();
  };

  const handleConfirmStatusToggle = () => {
    if (!statusToggleTarget || !canManage) return;
    upsertSupplier({
      ...statusToggleTarget.supplier,
      status: statusToggleTarget.nextStatus,
    });
  };

  const columns: DataColumn<Supplier>[] = [
    {
      key: 'code',
      header: 'Supplier ID / Code',
      sortable: true,
      sortValue: (s) => s.code,
      render: (s) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{s.code}</div>
          <div className="font-mono text-[11px] text-slate-500">{s.id}</div>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Supplier Name & GSTIN',
      sortable: true,
      sortValue: (s) => s.name,
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900">{s.name}</div>
          <div className="font-mono text-[11px] text-slate-500">{s.gstNumber}</div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact Person',
      render: (s) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{s.contactPerson}</div>
          <div className="text-slate-500">{s.email}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (s) => (
        <span className="text-xs tabular-nums text-slate-700 whitespace-nowrap">
          {s.phone}
        </span>
      ),
    },
    {
      key: 'materials',
      header: 'Supplied Materials',
      render: (s) => (
        <span className="text-xs text-slate-700">{s.materialCategories.join(', ')}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (s) => s.status,
      render: (s) => <StatusBadge status={s.status} />,
    },
  ];

  const avgOtd =
    suppliers.length > 0
      ? suppliers.reduce((a, s) => a + s.onTimeDeliveryPct, 0) / suppliers.length
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          canManage
            ? 'Procurement & Stores · Sourcing Directory'
            : 'Procurement & Stores · Read-Only Directory'
        }
        title="Supplier Management"
        description="Manage approved raw-material suppliers, GST registrations, contact details, supplied material categories, and vendor status."
        actions={
          canManage ? (
            <Button
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openAdd}
            >
              Add Supplier
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Suppliers"
          value={suppliers.length}
          detail={`${suppliers.filter((s) => s.status === 'Active').length} active · ${
            suppliers.filter((s) => s.status !== 'Active').length
          } inactive / hold`}
          icon={<Truck className="w-4 h-4" />}
        />
        <StatCard
          label="Avg. On-Time Delivery"
          value={formatPercent(avgOtd)}
          detail="Illustrative vendor fulfillment score"
          tone={avgOtd >= 90 ? 'positive' : 'warning'}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Supplied Material Groups"
          value={suppliedMaterialOptions.length}
          detail="Distinct material categories sourced"
        />
      </div>

      <DataTable
        rows={suppliers}
        columns={columns}
        searchPlaceholder="Search by ID, code, name, contact, GST number, address, or material..."
        searchPredicate={(s, q) =>
          s.id.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.contactPerson.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q) ||
          s.gstNumber.toLowerCase().includes(q) ||
          s.materialCategories.some((m) => m.toLowerCase().includes(q))
        }
        filters={[
          {
            key: 'materialCategory',
            label: 'Supplied Material',
            options: suppliedMaterialOptions,
            predicate: (s, v) => s.materialCategories.includes(v),
          },
          {
            key: 'status',
            label: 'Status',
            options: [
              { label: 'Active', value: 'Active' },
              { label: 'Inactive', value: 'Inactive' },
              { label: 'On Hold', value: 'On Hold' },
            ],
            predicate: (s, v) => s.status === v,
          },
        ]}
        onView={(s) => setViewingSupplier(s)}
        onEdit={canManage ? openEdit : undefined}
        onDelete={canManage ? (s) => setDeletingSupplier(s) : undefined}
        renderExtraActions={
          canManage
            ? (s) => {
                const isActive = s.status === 'Active';
                return (
                  <button
                    type="button"
                    onClick={() =>
                      setStatusToggleTarget({
                        supplier: s,
                        nextStatus: isActive ? 'Inactive' : 'Active',
                      })
                    }
                    title={isActive ? 'Deactivate supplier' : 'Activate supplier'}
                    aria-label={isActive ? 'Deactivate supplier' : 'Activate supplier'}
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

      {/* View Supplier Drawer */}
      <Drawer
        open={Boolean(viewingSupplier)}
        onClose={() => setViewingSupplier(null)}
        title={viewingSupplier?.name ?? ''}
        subtitle={`${viewingSupplier?.id ?? ''} · ${viewingSupplier?.code ?? ''}`}
        footer={
          canManage && viewingSupplier ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewingSupplier;
                  setViewingSupplier(null);
                  openEdit(target);
                }}
              >
                Edit Supplier
              </Button>
              <Button
                variant={viewingSupplier.status === 'Active' ? 'danger' : 'primary'}
                size="sm"
                onClick={() => {
                  const target = viewingSupplier;
                  setViewingSupplier(null);
                  setStatusToggleTarget({
                    supplier: target,
                    nextStatus: target.status === 'Active' ? 'Inactive' : 'Active',
                  });
                }}
              >
                {viewingSupplier.status === 'Active' ? 'Deactivate' : 'Activate'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {viewingSupplier && (
          <div className="space-y-6">
            <div className="space-y-1">
              <DetailRow label="Supplier ID" value={viewingSupplier.id} />
              <DetailRow label="Supplier Code" value={viewingSupplier.code} />
              <DetailRow label="Supplier Name" value={viewingSupplier.name} />
              <DetailRow label="Contact Person" value={viewingSupplier.contactPerson} />
              <DetailRow label="Email" value={viewingSupplier.email} />
              <DetailRow label="Phone" value={viewingSupplier.phone} />
              <DetailRow label="Address" value={viewingSupplier.address} />
              <DetailRow label="GST Number" value={viewingSupplier.gstNumber} />
              <DetailRow
                label="Supplied Materials"
                value={viewingSupplier.materialCategories.join(', ')}
              />
              <DetailRow
                label="On-Time Delivery"
                value={formatPercent(viewingSupplier.onTimeDeliveryPct)}
              />
              <DetailRow
                label="Accepted Material"
                value={formatPercent(viewingSupplier.acceptedMaterialPct)}
              />
              <DetailRow
                label="Status"
                value={<StatusBadge status={viewingSupplier.status} />}
              />
            </div>

            <div className="border-t border-slate-200 pt-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Linked Raw Materials in Inventory (
                {
                  data.rawMaterials.filter(
                    (rm) => rm.primarySupplierId === viewingSupplier.id
                  ).length
                }
                )
              </h3>
              <ul className="divide-y divide-slate-100 text-xs">
                {data.rawMaterials
                  .filter((rm) => rm.primarySupplierId === viewingSupplier.id)
                  .map((rm) => (
                    <li
                      key={rm.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-medium text-slate-900">{rm.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {rm.code} · {rm.category}
                        </div>
                      </div>
                      <span className="tabular-nums text-slate-700 font-medium">
                        {formatNumber(rm.availableQty)} {rm.baseUnit}
                      </span>
                    </li>
                  ))}
                {data.rawMaterials.filter(
                  (rm) => rm.primarySupplierId === viewingSupplier.id
                ).length === 0 && (
                  <li className="py-2 text-slate-500">
                    No raw materials currently map this vendor as preferred supplier.
                  </li>
                )}
              </ul>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Supplier Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={
          editingSupplier ? `Edit Supplier · ${editingSupplier.code}` : 'Add Supplier'
        }
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" form="supplier-form" variant="primary" size="sm">
              {editingSupplier ? 'Save Changes' : 'Create Supplier'}
            </Button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={saveSupplier} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Supplier ID
              </label>
              <input
                disabled
                value={form.id}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Supplier Code *
              </label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g., SUP-005"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.code && (
                <p className="text-[11px] text-red-600 mt-1">{errors.code}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as EntityStatus })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="On Hold">On Hold</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Supplier Name *
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Malwa Alloys & Metals Pvt. Ltd."
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.name && (
                <p className="text-[11px] text-red-600 mt-1">{errors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                GST Number *
              </label>
              <input
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                placeholder="23AAACN4521G1Z8"
                className="w-full h-9 px-3 text-sm font-mono uppercase border border-slate-300 rounded-lg"
              />
              {errors.gstNumber && (
                <p className="text-[11px] text-red-600 mt-1">{errors.gstNumber}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Person *
              </label>
              <input
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                placeholder="Full name"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.contactPerson && (
                <p className="text-[11px] text-red-600 mt-1">{errors.contactPerson}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="orders@supplier.in"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.email && (
                <p className="text-[11px] text-red-600 mt-1">{errors.email}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone *
              </label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 731 400 1234"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.phone && (
                <p className="text-[11px] text-red-600 mt-1">{errors.phone}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Address *
            </label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Plot / Industrial Area, City, State PIN"
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
            {errors.address && (
              <p className="text-[11px] text-red-600 mt-1">{errors.address}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Supplied Materials (comma-separated) *
            </label>
            <input
              value={form.materialCategories}
              onChange={(e) =>
                setForm({ ...form, materialCategories: e.target.value })
              }
              placeholder="e.g., Copper Winding Wire, Conductors, Brass Terminals"
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
            {errors.materialCategories && (
              <p className="text-[11px] text-red-600 mt-1">
                {errors.materialCategories}
              </p>
            )}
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
        } Supplier?`}
        description={`Set "${statusToggleTarget?.supplier.name}" (${statusToggleTarget?.supplier.code}) status to ${statusToggleTarget?.nextStatus}?`}
        confirmLabel={
          statusToggleTarget?.nextStatus === 'Active' ? 'Activate' : 'Deactivate'
        }
        destructive={statusToggleTarget?.nextStatus === 'Inactive'}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingSupplier)}
        onClose={() => setDeletingSupplier(null)}
        onConfirm={() => deletingSupplier && deleteSupplier(deletingSupplier.id)}
        title="Delete Supplier?"
        description={`Remove supplier "${deletingSupplier?.name}" from the directory?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
