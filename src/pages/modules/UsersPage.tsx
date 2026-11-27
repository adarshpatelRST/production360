import React, { useMemo, useState } from 'react';
import {
  Plus,
  Power,
  PowerOff,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { UserProfile, UserRole } from '../../types';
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

export const UsersPage: React.FC = () => {
  const { data, currentUser, upsertUser, deleteUser } = useAppState();

  // Only Super Admin can manage users
  const isSuperAdmin = currentUser?.role === UserRole.SUPER_ADMIN;

  const [viewingUser, setViewingUser] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);
  const [statusToggleUser, setStatusToggleUser] = useState<UserProfile | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const getEmptyUserForm = () => ({
    id: '',
    employeeCode: '',
    name: '',
    email: '',
    phone: '',
    role: '' as UserRole | '',
    companyId: '',
    plantId: '',
    department: 'Production' as UserProfile['department'],
    status: 'Active' as UserProfile['status'],
  });

  const [form, setForm] = useState(getEmptyUserForm);

  const plantsForSelectedCompany = useMemo(
    () => data.plants.filter((p) => p.companyId === form.companyId),
    [data.plants, form.companyId]
  );

  const closeModal = () => {
    setModalOpen(false);
    setEditingUser(null);
    setErrors({});
    setForm(getEmptyUserForm());
  };

  const openAdd = () => {
    setEditingUser(null);
    setErrors({});
    setForm({
      ...getEmptyUserForm(),
      id: `usr-${Date.now().toString().slice(-4)}`,
      employeeCode: `EMP-${1080 + data.users.length}`,
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserProfile) => {
    setEditingUser(u);
    setErrors({});
    setForm({
      id: u.id,
      employeeCode: u.employeeCode,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      companyId: u.companyId,
      plantId: u.plantId,
      department: u.department,
      status: u.status,
    });
    setModalOpen(true);
  };

  const handleCompanyChange = (newCompanyId: string) => {
    const matchingPlants = data.plants.filter((p) => p.companyId === newCompanyId);
    setForm((prev) => ({
      ...prev,
      companyId: newCompanyId,
      plantId: matchingPlants.some((p) => p.id === prev.plantId)
        ? prev.plantId
        : matchingPlants[0]?.id ?? '',
    }));
  };

  const ASSIGNABLE_ROLES = useMemo(
    () => Object.values(UserRole).filter((r) => r !== UserRole.SUPER_ADMIN),
    []
  );

  const isEditingSuperAdmin = editingUser?.role === UserRole.SUPER_ADMIN;

  const validateUserForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Full Name is required.';

    if (!form.email.trim()) {
      errs.email = 'Email is required.';
    } else if (!isValidEmail(form.email)) {
      errs.email = 'Please enter a valid email address.';
    } else {
      const normalized = form.email.trim().toLowerCase();
      const duplicate = data.users.some(
        (u) => u.email.trim().toLowerCase() === normalized && u.id !== editingUser?.id
      );
      if (duplicate) {
        errs.email = 'Duplicate email addresses are not allowed.';
      }
    }

    if (!form.phone.trim()) {
      errs.phone = 'Phone number is required.';
    } else if (!isValidPhone(form.phone)) {
      errs.phone = 'Enter a valid phone number (8–15 digits).';
    }

    if (!form.role) {
      errs.role = 'A user must have an assigned role.';
    } else if (!isEditingSuperAdmin && form.role === UserRole.SUPER_ADMIN) {
      errs.role = 'Only one Super Admin user is permitted in the system.';
    } else if (isEditingSuperAdmin && form.role !== UserRole.SUPER_ADMIN) {
      errs.role = 'The Super Admin role is locked and cannot be reassigned.';
    }

    if (!form.companyId) {
      errs.companyId = 'Company assignment is required.';
    }

    if (!form.plantId) {
      errs.plantId = 'Plant assignment is required.';
    } else {
      const selectedPlant = data.plants.find((p) => p.id === form.plantId);
      if (!selectedPlant || selectedPlant.companyId !== form.companyId) {
        errs.plantId = 'Assigned plant must belong to the selected company.';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !validateUserForm() || !form.role) return;

    const res = upsertUser({
      id: editingUser?.id ?? form.id,
      employeeCode: form.employeeCode.trim() || `EMP-${Date.now().toString().slice(-4)}`,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      role: isEditingSuperAdmin ? UserRole.SUPER_ADMIN : (form.role as UserRole),
      companyId: form.companyId,
      plantId: form.plantId,
      department: form.department,
      assignedShiftId: editingUser?.assignedShiftId,
      status: isEditingSuperAdmin ? 'Active' : form.status,
    });
    if (!res.ok) {
      setErrors({ role: res.error ?? 'Unable to save user.' });
      return;
    }
    closeModal();
  };

  const handleConfirmStatusToggle = () => {
    if (!statusToggleUser || !isSuperAdmin) return;
    if (
      statusToggleUser.id === currentUser?.id ||
      statusToggleUser.role === UserRole.SUPER_ADMIN
    ) {
      return;
    }
    upsertUser({
      ...statusToggleUser,
      status: statusToggleUser.status === 'Active' ? 'Inactive' : 'Active',
    });
  };

  const columns: DataColumn<UserProfile>[] = [
    {
      key: 'id',
      header: 'User ID',
      sortable: true,
      sortValue: (u) => u.employeeCode,
      render: (u) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {u.employeeCode}
          </div>
          <div className="font-mono text-[11px] text-slate-500">{u.id}</div>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Full Name & Email',
      sortable: true,
      sortValue: (u) => u.name,
      render: (u) => (
        <div>
          <div className="font-medium text-slate-900">{u.name}</div>
          <div className="text-xs text-slate-500">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (u) => (
        <span className="text-xs tabular-nums text-slate-700 whitespace-nowrap">
          {u.phone}
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Assigned Role',
      sortable: true,
      sortValue: (u) => u.role,
      render: (u) => <span className="text-xs font-medium text-slate-800">{u.role}</span>,
    },
    {
      key: 'companyPlant',
      header: 'Company & Plant',
      render: (u) => {
        const comp = data.companies.find((c) => c.id === u.companyId);
        const plant = data.plants.find((p) => p.id === u.plantId);
        return (
          <div className="text-xs">
            <div className="font-medium text-slate-800">{comp?.code ?? '—'}</div>
            <div className="text-slate-500">{plant?.name ?? '—'}</div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (u) => u.status,
      render: (u) => <StatusBadge status={u.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        metaText="Administration · Super Admin Access Only"
        title="User Management"
        description="Create and manage user accounts, assign one of the six approved roles, and map users to companies and plants."
        actions={
          isSuperAdmin ? (
            <Button
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openAdd}
            >
              Add User
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Users"
          value={data.users.length}
          detail={`Across ${data.companies.length} companies`}
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Active Users"
          value={data.users.filter((u) => u.status === 'Active').length}
          detail={`${data.users.filter((u) => u.status === 'Inactive').length} deactivated`}
          tone="positive"
          icon={<UserCheck className="w-4 h-4" />}
        />
        <StatCard
          label="Approved Roles"
          value={Object.values(UserRole).length}
          detail="Single primary role per user"
          icon={<Shield className="w-4 h-4" />}
        />
      </div>

      <DataTable
        rows={data.users}
        columns={columns}
        searchPlaceholder="Search users by name, email, phone, or ID..."
        searchPredicate={(u, q) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q) ||
          u.employeeCode.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
        }
        filters={[
          {
            key: 'role',
            label: 'Role',
            options: Object.values(UserRole).map((r) => ({ label: r, value: r })),
            predicate: (u, val) => u.role === val,
          },
          {
            key: 'companyId',
            label: 'Company',
            options: data.companies.map((c) => ({ label: c.name, value: c.id })),
            predicate: (u, val) => u.companyId === val,
          },
          {
            key: 'plantId',
            label: 'Plant',
            options: data.plants.map((p) => ({ label: p.name, value: p.id })),
            predicate: (u, val) => u.plantId === val,
          },
          {
            key: 'status',
            label: 'Status',
            options: [
              { label: 'Active', value: 'Active' },
              { label: 'Inactive', value: 'Inactive' },
            ],
            predicate: (u, val) => u.status === val,
          },
        ]}
        onView={(u) => setViewingUser(u)}
        onEdit={isSuperAdmin ? openEdit : undefined}
        onDelete={
          isSuperAdmin
            ? (u) => {
                if (u.id === currentUser?.id || u.role === UserRole.SUPER_ADMIN) return;
                setDeletingUser(u);
              }
            : undefined
        }
        renderExtraActions={
          isSuperAdmin
            ? (u) => {
                const isProtected =
                  u.id === currentUser?.id || u.role === UserRole.SUPER_ADMIN;
                const isActive = u.status === 'Active';
                return (
                  <button
                    type="button"
                    disabled={isProtected}
                    onClick={() => setStatusToggleUser(u)}
                    title={
                      isProtected
                        ? 'Super Admin account cannot be deactivated'
                        : isActive
                        ? 'Deactivate user'
                        : 'Activate user'
                    }
                    aria-label={isActive ? 'Deactivate user' : 'Activate user'}
                    className={`p-1.5 rounded-md transition-colors ${
                      isProtected
                        ? 'opacity-30 cursor-not-allowed text-slate-400'
                        : isActive
                        ? 'text-slate-500 hover:text-amber-700 hover:bg-amber-50 cursor-pointer'
                        : 'text-emerald-600 hover:bg-emerald-50 cursor-pointer'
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

      {/* View User Drawer */}
      <Drawer
        open={Boolean(viewingUser)}
        onClose={() => setViewingUser(null)}
        title={viewingUser?.name ?? ''}
        subtitle={`${viewingUser?.employeeCode ?? ''} · ${viewingUser?.id ?? ''}`}
        footer={
          isSuperAdmin && viewingUser ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewingUser;
                  setViewingUser(null);
                  openEdit(target);
                }}
              >
                Edit User
              </Button>
              {viewingUser.id !== currentUser?.id &&
                viewingUser.role !== UserRole.SUPER_ADMIN && (
                  <Button
                    variant={viewingUser.status === 'Active' ? 'danger' : 'primary'}
                    size="sm"
                    onClick={() => {
                      const target = viewingUser;
                      setViewingUser(null);
                      setStatusToggleUser(target);
                    }}
                  >
                    {viewingUser.status === 'Active' ? 'Deactivate' : 'Activate'}
                  </Button>
                )}
            </div>
          ) : undefined
        }
      >
        {viewingUser && (
          <div className="space-y-1">
            <DetailRow label="User ID" value={viewingUser.id} />
            <DetailRow label="Employee Code" value={viewingUser.employeeCode} />
            <DetailRow label="Full Name" value={viewingUser.name} />
            <DetailRow label="Email" value={viewingUser.email} />
            <DetailRow label="Phone" value={viewingUser.phone} />
            <DetailRow label="Assigned Role" value={viewingUser.role} />
            <DetailRow
              label="Company"
              value={
                data.companies.find((c) => c.id === viewingUser.companyId)?.name ?? '—'
              }
            />
            <DetailRow
              label="Plant"
              value={data.plants.find((p) => p.id === viewingUser.plantId)?.name ?? '—'}
            />
            <DetailRow label="Department" value={viewingUser.department} />
            <DetailRow
              label="Status"
              value={<StatusBadge status={viewingUser.status} />}
            />
          </div>
        )}
      </Drawer>

      {/* Add/Edit User Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingUser ? `Edit User · ${editingUser.employeeCode}` : 'Create User'}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" form="user-form" variant="primary" size="sm">
              {editingUser ? 'Save Changes' : 'Create User'}
            </Button>
          </>
        }
      >
        <form id="user-form" onSubmit={saveUser} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                User ID
              </label>
              <input
                disabled
                value={form.id}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Employee Code
              </label>
              <input
                value={form.employeeCode}
                onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={form.status}
                disabled={editingUser?.id === currentUser?.id || isEditingSuperAdmin}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as UserProfile['status'] })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Rohan Kulkarni"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.name && (
                <p className="text-[11px] text-red-600 mt-1">{errors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone *
              </label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98260 55443"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.phone && (
                <p className="text-[11px] text-red-600 mt-1">{errors.phone}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@bharatprecision.in"
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
            {errors.email && (
              <p className="text-[11px] text-red-600 mt-1">{errors.email}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Role *
              </label>
              {isEditingSuperAdmin ? (
                <>
                  <input
                    disabled
                    value={UserRole.SUPER_ADMIN}
                    className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-medium"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Unique system administrator role (locked).
                  </p>
                </>
              ) : (
                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm({ ...form, role: e.target.value as UserRole | '' })
                  }
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="">Select Role</option>
                  {ASSIGNABLE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              )}
              {errors.role && (
                <p className="text-[11px] text-red-600 mt-1">{errors.role}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department
              </label>
              <select
                value={form.department}
                onChange={(e) =>
                  setForm({
                    ...form,
                    department: e.target.value as UserProfile['department'],
                  })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Production">Production</option>
                <option value="Stores">Stores</option>
                <option value="Procurement">Procurement</option>
                <option value="Quality">Quality</option>
                <option value="Administration">Administration</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company *
              </label>
              <select
                value={form.companyId}
                onChange={(e) => handleCompanyChange(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Company</option>
                {data.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.companyId && (
                <p className="text-[11px] text-red-600 mt-1">{errors.companyId}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plant * (Filtered by Company)
              </label>
              <select
                value={form.plantId}
                onChange={(e) => setForm({ ...form, plantId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">
                  {!form.companyId
                    ? 'Select Company First'
                    : plantsForSelectedCompany.length === 0
                    ? 'No plants under selected company'
                    : 'Select Plant'}
                </option>
                {plantsForSelectedCompany.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
              {errors.plantId && (
                <p className="text-[11px] text-red-600 mt-1">{errors.plantId}</p>
              )}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusToggleUser)}
        onClose={() => setStatusToggleUser(null)}
        onConfirm={handleConfirmStatusToggle}
        title={`${
          statusToggleUser?.status === 'Active' ? 'Deactivate' : 'Activate'
        } User?`}
        description={`Set user "${statusToggleUser?.name}" (${statusToggleUser?.email}) to ${
          statusToggleUser?.status === 'Active' ? 'Inactive' : 'Active'
        }?`}
        confirmLabel={
          statusToggleUser?.status === 'Active' ? 'Deactivate' : 'Activate'
        }
        destructive={statusToggleUser?.status === 'Active'}
      />

      <ConfirmDialog
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={() => deletingUser && deleteUser(deletingUser.id)}
        title="Delete User?"
        description={`Remove user "${deletingUser?.name}" (${deletingUser?.employeeCode})?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
