import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  ClipboardCheck,
  Clock,
  Plus,
  UserCheck,
  Users,
} from 'lucide-react';
import { getModuleAccess } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { Shift, UserRole } from '../../types';
import { formatDateShort, formatNumber, formatTime12h } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

const SHIFT_PRESETS = [
  {
    label: 'Morning (06:00 AM – 02:00 PM)',
    name: 'Morning Shift',
    startTime: '06:00',
    endTime: '14:00',
  },
  {
    label: 'Evening (02:00 PM – 10:00 PM)',
    name: 'Evening Shift',
    startTime: '14:00',
    endTime: '22:00',
  },
  {
    label: 'Night (10:00 PM – 06:00 AM)',
    name: 'Night Shift',
    startTime: '22:00',
    endTime: '06:00',
  },
];

export const ShiftsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    scopedPlants,
    upsertShift,
    deleteShift,
  } = useAppState();

  const canManage = currentUser
    ? getModuleAccess(currentUser.role, 'shifts') === 'full'
    : false;
  const canRecordOutput = currentUser
    ? getModuleAccess(currentUser.role, 'production-entries') === 'full'
    : false;

  const [viewMode, setViewMode] = useState<'schedule' | 'roster'>('schedule');
  const [viewingShift, setViewingShift] = useState<Shift | null>(null);
  const [deletingShift, setDeletingShift] = useState<Shift | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const companySupervisors = useMemo(
    () =>
      data.users.filter(
        (u) =>
          u.companyId === selectedCompanyId &&
          (u.role === UserRole.SUPERVISOR || u.role === UserRole.PRODUCTION_MANAGER) &&
          u.status === 'Active'
      ),
    [data.users, selectedCompanyId]
  );

  const companyOperators = useMemo(
    () =>
      data.users.filter(
        (u) =>
          u.companyId === selectedCompanyId &&
          u.role === UserRole.OPERATOR &&
          u.status === 'Active'
      ),
    [data.users, selectedCompanyId]
  );

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    data.users.forEach((u) => map.set(u.id, u.name));
    return map;
  }, [data.users]);

  const plantNameMap = useMemo(() => {
    const map = new Map<string, string>();
    data.plants.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [data.plants]);

  const getEmptyShiftForm = () => ({
    id: '',
    code: '',
    name: '',
    plantId: '',
    startTime: '',
    endTime: '',
    breakMinutes: '',
    supervisorId: '',
    assignedOperatorIds: [] as string[],
    targetUnits: '',
    handoverNotes: '',
    status: 'Upcoming' as Shift['status'],
  });

  const [form, setForm] = useState(getEmptyShiftForm);

  const shifts = useMemo(
    () =>
      data.shifts.filter(
        (s) =>
          s.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || s.plantId === selectedPlantId)
      ),
    [data.shifts, selectedCompanyId, selectedPlantId]
  );

  const plantOperatorsForForm = useMemo(() => {
    const samePlant = companyOperators.filter((o) => o.plantId === form.plantId);
    const otherPlant = companyOperators.filter((o) => o.plantId !== form.plantId);
    return [...samePlant, ...otherPlant];
  }, [companyOperators, form.plantId]);

  const closeModal = () => {
    setModalOpen(false);
    setEditingShift(null);
    setErrors({});
    setForm(getEmptyShiftForm());
  };

  const openAdd = () => {
    setEditingShift(null);
    setErrors({});
    setForm({
      ...getEmptyShiftForm(),
      id: `shf-${Date.now().toString().slice(-5)}`,
      code: `SHF-${shifts.length + 1}`,
      plantId: selectedPlantId !== 'all' ? selectedPlantId : '',
    });
    setModalOpen(true);
  };

  const openEdit = (s: Shift) => {
    setEditingShift(s);
    setErrors({});
    setForm({
      id: s.id,
      code: s.code,
      name: s.name,
      plantId: s.plantId,
      startTime: s.startTime,
      endTime: s.endTime,
      breakMinutes: String(s.breakMinutes),
      supervisorId: s.supervisorId,
      assignedOperatorIds: [...(s.assignedOperatorIds ?? [])],
      targetUnits: String(s.targetUnits),
      handoverNotes: s.handoverNotes,
      status: s.status,
    });
    setModalOpen(true);
  };

  const toggleOperator = (operatorId: string) => {
    setForm((prev) => {
      const exists = prev.assignedOperatorIds.includes(operatorId);
      return {
        ...prev,
        assignedOperatorIds: exists
          ? prev.assignedOperatorIds.filter((id) => id !== operatorId)
          : [...prev.assignedOperatorIds, operatorId],
      };
    });
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.code.trim()) {
      errs.code = 'Shift ID / Code is required.';
    } else {
      const normalized = form.code.trim().toLowerCase();
      const dup = data.shifts.some(
        (s) =>
          s.companyId === selectedCompanyId &&
          s.plantId === form.plantId &&
          s.code.trim().toLowerCase() === normalized &&
          s.id !== editingShift?.id
      );
      if (dup) errs.code = 'Shift ID / Code already exists for this plant.';
    }
    if (!form.name.trim()) errs.name = 'Shift Name is required.';
    if (!form.plantId) errs.plantId = 'Plant selection is required.';
    if (!form.supervisorId) errs.supervisorId = 'Supervisor assignment is required.';
    if (!form.startTime) errs.startTime = 'Start Time is required.';
    if (!form.endTime) errs.endTime = 'End Time is required.';
    if (form.startTime && form.endTime && form.startTime === form.endTime) {
      errs.endTime = 'End Time must differ from Start Time.';
    }
    if (form.assignedOperatorIds.length === 0) {
      errs.assignedOperatorIds = 'Assign at least one operator to this shift.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !validateForm()) return;

    const supervisor = data.users.find((u) => u.id === form.supervisorId);
    upsertShift({
      id: editingShift?.id ?? form.id,
      companyId: selectedCompanyId,
      plantId: form.plantId,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      breakMinutes: Math.max(0, Number(form.breakMinutes) || 0),
      supervisorId: form.supervisorId,
      supervisorName: supervisor?.name ?? editingShift?.supervisorName ?? 'Supervisor',
      assignedOperatorIds: form.assignedOperatorIds,
      assignedOperatorCount: form.assignedOperatorIds.length,
      targetUnits: Math.max(0, Number(form.targetUnits) || 0),
      actualGoodUnits: editingShift?.actualGoodUnits ?? 0,
      actualRejectedUnits: editingShift?.actualRejectedUnits ?? 0,
      handoverNotes: form.handoverNotes.trim(),
      status: form.status,
    });
    closeModal();
  };

  const getOperatorNames = (shift: Shift): string[] =>
    (shift.assignedOperatorIds ?? [])
      .map((id) => userNameMap.get(id))
      .filter((name): name is string => Boolean(name));

  const columns: DataColumn<Shift>[] = [
    {
      key: 'code',
      header: 'Shift ID / Name',
      sortable: true,
      sortValue: (s) => s.code,
      render: (s) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{s.code}</div>
          <div className="text-sm font-medium text-slate-800">{s.name}</div>
        </div>
      ),
    },
    {
      key: 'timing',
      header: 'Schedule & Plant',
      sortable: true,
      sortValue: (s) => s.startTime,
      render: (s) => (
        <div>
          <div className="text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
            {formatTime12h(s.startTime)} – {formatTime12h(s.endTime)}
          </div>
          <div className="text-xs text-slate-500">
            {plantNameMap.get(s.plantId) ?? s.plantId}
          </div>
        </div>
      ),
    },
    {
      key: 'supervisor',
      header: 'Supervisor',
      sortable: true,
      sortValue: (s) => s.supervisorName,
      render: (s) => (
        <div className="text-xs font-medium text-slate-900">{s.supervisorName}</div>
      ),
    },
    {
      key: 'operators',
      header: 'Assigned Operators',
      render: (s) => {
        const names = getOperatorNames(s);
        return (
          <div className="text-xs">
            <div className="font-medium text-slate-800">
              {names.length > 0 ? names.join(', ') : `${s.assignedOperatorCount} assigned`}
            </div>
            <div className="text-[11px] text-slate-500">
              {names.length || s.assignedOperatorCount} operator
              {(names.length || s.assignedOperatorCount) === 1 ? '' : 's'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'output',
      header: 'Good / Target',
      align: 'right',
      sortable: true,
      sortValue: (s) => s.actualGoodUnits,
      render: (s) => (
        <div className="text-right tabular-nums text-xs">
          <span className="font-semibold text-emerald-700">
            {formatNumber(s.actualGoodUnits)}
          </span>{' '}
          <span className="text-slate-500">/ {formatNumber(s.targetUnits)}</span>
        </div>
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

  const viewingShiftEntries = viewingShift
    ? data.productionEntries.filter((pe) => pe.shiftId === viewingShift.id)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          canManage
            ? 'Production · Shift Scheduling & Workforce Allocation'
            : 'Production · Shift Schedule Overview'
        }
        title="Shift Management"
        description="Configure Morning, Evening, and Night shifts across plants, assign supervisors and operators, and monitor shift schedules and status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canRecordOutput && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ClipboardCheck className="w-4 h-4" />}
                onClick={() => navigate('/production-entries')}
              >
                Production Entry
              </Button>
            )}
            {canManage && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={openAdd}
              >
                Create Shift
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Active Shifts"
          value={shifts.filter((s) => s.status === 'Active').length}
          detail={`${shifts.length} total shifts configured (${shifts.filter((s) => s.status === 'Upcoming').length} upcoming)`}
          icon={<Clock className="w-4 h-4" />}
        />
        <StatCard
          label="Assigned Operators"
          value={formatNumber(
            shifts.reduce(
              (acc, s) =>
                acc +
                ((s.assignedOperatorIds?.length ?? 0) || s.assignedOperatorCount),
              0
            )
          )}
          detail="Operators allocated across scheduled shifts"
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Shift Good Output"
          value={formatNumber(shifts.reduce((a, s) => a + s.actualGoodUnits, 0))}
          detail={`Target: ${formatNumber(
            shifts.reduce((a, s) => a + s.targetUnits, 0)
          )} units`}
          tone="positive"
          icon={<UserCheck className="w-4 h-4" />}
        />
      </div>

      {/* View Toggle: Shift Schedule vs Roster Table */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('schedule')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              viewMode === 'schedule'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Shift Schedule ({shifts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('roster')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              viewMode === 'roster'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Shift Roster Table</span>
          </button>
        </div>
      </div>

      {viewMode === 'schedule' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {shifts.map((shift) => {
            const operatorNames = getOperatorNames(shift);
            const achievementPct =
              shift.targetUnits > 0
                ? Math.min(
                    100,
                    Math.round((shift.actualGoodUnits / shift.targetUnits) * 100)
                  )
                : 0;
            return (
              <div
                key={shift.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-semibold text-slate-500">
                        {shift.code} · {plantNameMap.get(shift.plantId) ?? shift.plantId}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                        {shift.name}
                      </h3>
                    </div>
                    <StatusBadge status={shift.status} />
                  </div>

                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>
                      {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{shift.breakMinutes}m break</span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Supervisor</span>
                      <span className="font-medium text-slate-900">
                        {shift.supervisorName}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-slate-500 shrink-0">Operators</span>
                      <span className="font-medium text-slate-800 text-right">
                        {operatorNames.length > 0
                          ? operatorNames.join(', ')
                          : `${shift.assignedOperatorCount} assigned`}
                      </span>
                    </div>
                  </div>

                  {/* Target vs Actual bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-500">Shift Output</span>
                      <span className="font-semibold text-slate-900">
                        {formatNumber(shift.actualGoodUnits)} /{' '}
                        {formatNumber(shift.targetUnits)} ({achievementPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F2744] rounded-full"
                        style={{ width: `${achievementPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setViewingShift(shift)}
                    className="text-xs font-medium text-[#0F2744] hover:underline cursor-pointer"
                  >
                    View Schedule &amp; Logs
                  </button>
                  <div className="flex items-center gap-2">
                    {canRecordOutput && shift.status === 'Active' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          navigate(`/production-entries?shiftId=${shift.id}`)
                        }
                      >
                        Log Output
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(shift)}
                      >
                        Edit Shift
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {shifts.length === 0 && (
            <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No shifts configured for the selected company or plant filter.
            </div>
          )}
        </div>
      ) : (
        <DataTable
          rows={shifts}
          columns={columns}
          searchPlaceholder="Search shifts by ID, name, plant, supervisor, or operator..."
          searchPredicate={(s, q) => {
            const ops = getOperatorNames(s).join(' ').toLowerCase();
            return (
              s.name.toLowerCase().includes(q) ||
              s.code.toLowerCase().includes(q) ||
              s.supervisorName.toLowerCase().includes(q) ||
              (plantNameMap.get(s.plantId) ?? '').toLowerCase().includes(q) ||
              ops.includes(q)
            );
          }}
          filters={[
            {
              key: 'plantId',
              label: 'Plant',
              options: scopedPlants.map((p) => ({ label: p.name, value: p.id })),
              predicate: (s, v) => s.plantId === v,
            },
            {
              key: 'status',
              label: 'Status',
              options: [
                { label: 'Active', value: 'Active' },
                { label: 'Upcoming', value: 'Upcoming' },
                { label: 'Completed', value: 'Completed' },
              ],
              predicate: (s, v) => s.status === v,
            },
          ]}
          onView={(s) => setViewingShift(s)}
          onEdit={canManage ? openEdit : undefined}
          onDelete={canManage ? (s) => setDeletingShift(s) : undefined}
        />
      )}

      {/* View Shift Drawer */}
      <Drawer
        open={Boolean(viewingShift)}
        onClose={() => setViewingShift(null)}
        title={viewingShift?.name ?? ''}
        subtitle={`${viewingShift?.code ?? ''} · ${
          viewingShift ? plantNameMap.get(viewingShift.plantId) ?? '' : ''
        }`}
        footer={
          viewingShift ? (
            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = viewingShift;
                    setViewingShift(null);
                    openEdit(target);
                  }}
                >
                  Edit / Assign Team
                </Button>
              )}
              {canRecordOutput && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const shiftId = viewingShift.id;
                    setViewingShift(null);
                    navigate(`/production-entries?shiftId=${shiftId}`);
                  }}
                >
                  Record Production Entry
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {viewingShift && (
          <div className="space-y-6">
            <div className="space-y-1">
              <DetailRow
                label="Shift ID"
                value={`${viewingShift.code} (${viewingShift.id})`}
              />
              <DetailRow label="Shift Name" value={viewingShift.name} />
              <DetailRow
                label="Plant"
                value={plantNameMap.get(viewingShift.plantId) ?? viewingShift.plantId}
              />
              <DetailRow
                label="Timing"
                value={`${formatTime12h(viewingShift.startTime)} – ${formatTime12h(
                  viewingShift.endTime
                )}`}
              />
              <DetailRow
                label="Break Allowance"
                value={`${viewingShift.breakMinutes} mins`}
              />
              <DetailRow label="Supervisor" value={viewingShift.supervisorName} />
              <DetailRow
                label="Assigned Operators"
                value={
                  getOperatorNames(viewingShift).length > 0
                    ? getOperatorNames(viewingShift).join(', ')
                    : `${viewingShift.assignedOperatorCount} operators`
                }
              />
              <DetailRow
                label="Shift Target"
                value={formatNumber(viewingShift.targetUnits)}
              />
              <DetailRow
                label="Actual Good Units"
                value={formatNumber(viewingShift.actualGoodUnits)}
              />
              <DetailRow
                label="Actual Rejected"
                value={formatNumber(viewingShift.actualRejectedUnits)}
              />
              <DetailRow
                label="Status"
                value={<StatusBadge status={viewingShift.status} />}
              />
            </div>

            <div className="border-t border-slate-200 pt-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                Shift Handover Notes
              </h3>
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                {viewingShift.handoverNotes || 'No handover notes logged yet.'}
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Production Entries Logged on Shift ({viewingShiftEntries.length})
              </h3>
              {viewingShiftEntries.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No production entries recorded for this shift yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {viewingShiftEntries.slice(0, 6).map((pe) => (
                    <li
                      key={pe.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-medium text-slate-900">
                          {pe.entryNumber} · {pe.workOrderNumber}
                        </div>
                        <div className="text-slate-500">
                          {pe.operatorName} · {formatDateShort(pe.entryDate)}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold text-emerald-700">
                          +{formatNumber(pe.goodQty)} good
                        </div>
                        {pe.rejectedQty > 0 && (
                          <div className="text-red-600">{pe.rejectedQty} rej</div>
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

      {/* Create / Edit Shift Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={
          editingShift ? `Edit Shift · ${editingShift.code}` : 'Create Production Shift'
        }
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" form="shift-form" variant="primary" size="sm">
              {editingShift ? 'Save Changes' : 'Create Shift'}
            </Button>
          </>
        }
      >
        <form id="shift-form" onSubmit={saveShift} noValidate autoComplete="off" className="space-y-4">
          {!editingShift && (
            <div>
              <div className="text-xs font-medium text-slate-700 mb-1.5">
                Quick Shift Schedule Templates
              </div>
              <div className="flex flex-wrap gap-2">
                {SHIFT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        name: preset.name,
                        startTime: preset.startTime,
                        endTime: preset.endTime,
                      }))
                    }
                    className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Shift ID / Code *
              </label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="SHF-IND-A"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg font-mono"
              />
              {errors.code && (
                <p className="text-[11px] text-red-600 mt-1">{errors.code}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Shift Name *
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Morning Shift (A)"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.name && (
                <p className="text-[11px] text-red-600 mt-1">{errors.name}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                Supervisor *
              </label>
              <select
                value={form.supervisorId}
                onChange={(e) => setForm({ ...form, supervisorId: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select Supervisor</option>
                {companySupervisors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role === UserRole.PRODUCTION_MANAGER ? 'Prod. Mgr' : 'Supervisor'})
                  </option>
                ))}
              </select>
              {errors.supervisorId && (
                <p className="text-[11px] text-red-600 mt-1">{errors.supervisorId}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Shift Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as Shift['status'] })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Active">Active</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Time *
              </label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.startTime && (
                <p className="text-[11px] text-red-600 mt-1">{errors.startTime}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Time *
              </label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {errors.endTime && (
                <p className="text-[11px] text-red-600 mt-1">{errors.endTime}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Break (mins)
              </label>
              <input
                type="number"
                min={0}
                value={form.breakMinutes}
                onChange={(e) =>
                  setForm({ ...form, breakMinutes: e.target.value })
                }
                placeholder="30"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Units
              </label>
              <input
                type="number"
                min={0}
                value={form.targetUnits}
                onChange={(e) =>
                  setForm({ ...form, targetUnits: e.target.value })
                }
                placeholder="100"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          {/* Assigned Operators Multi-Select */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Assigned Operators * ({form.assignedOperatorIds.length} selected)
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    assignedOperatorIds: companyOperators
                      .filter((o) => o.plantId === prev.plantId)
                      .map((o) => o.id),
                  }))
                }
                className="text-[11px] font-medium text-[#0F2744] hover:underline cursor-pointer"
              >
                Select Plant Operators
              </button>
            </div>
            <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50 max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
              {plantOperatorsForForm.length === 0 ? (
                <p className="text-xs text-slate-500 col-span-full">
                  No active operators found in this company.
                </p>
              ) : (
                plantOperatorsForForm.map((op) => {
                  const checked = form.assignedOperatorIds.includes(op.id);
                  return (
                    <label
                      key={op.id}
                      className={`flex items-center gap-2 p-2 rounded-md border text-xs cursor-pointer ${
                        checked
                          ? 'bg-white border-[#0F2744] text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOperator(op.id)}
                        className="rounded border-slate-300"
                      />
                      <div className="min-w-0">
                        <div className="font-medium truncate">{op.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {op.employeeCode} · {plantNameMap.get(op.plantId) ?? op.plantId}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            {errors.assignedOperatorIds && (
              <p className="text-[11px] text-red-600 mt-1">
                {errors.assignedOperatorIds}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Handover Notes
            </label>
            <textarea
              rows={2}
              value={form.handoverNotes}
              onChange={(e) => setForm({ ...form, handoverNotes: e.target.value })}
              placeholder="Shift notes, material readiness, or pending work-order handoff..."
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingShift)}
        onClose={() => setDeletingShift(null)}
        onConfirm={() => deletingShift && deleteShift(deletingShift.id)}
        title="Delete Shift?"
        description={`Remove shift "${deletingShift?.name}" (${deletingShift?.code})?`}
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
};
