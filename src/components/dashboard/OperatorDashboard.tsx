import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  Target,
} from 'lucide-react';
import {
  sortProductionEntriesNewestFirst,
  useAppState,
} from '../../context/AppStateContext';
import { WorkOrder } from '../../types';
import {
  formatCreatedTime12h,
  formatDateShort,
  formatNumber,
  getLocalIsoDate,
} from '../../utils/formatters';
import { ProductionTrendChart } from '../charts/ProductionTrendChart';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';
import { StatCard } from '../ui/StatCard';
import { StatusBadge } from '../ui/StatusBadge';
import {
  buildProductionTrendPoints,
  DateRangeKey,
  isDateInRange,
} from './dashboardUtils';

interface OperatorDashboardProps {
  dateRange: DateRangeKey;
}

export const OperatorDashboard: React.FC<OperatorDashboardProps> = ({ dateRange }) => {
  const { data, currentUser, recordProductionEntry } = useAppState();
  const navigate = useNavigate();

  const assignedWorkOrders = useMemo(
    () =>
      data.workOrders.filter((w) => {
        if (!currentUser) return false;
        const linkedShift = data.shifts.find((s) => s.id === w.shiftId);
        return (
          w.assignedOperatorIds.includes(currentUser.id) ||
          Boolean(linkedShift?.assignedOperatorIds.includes(currentUser.id))
        );
      }),
    [data.workOrders, data.shifts, currentUser]
  );

  const actionableOrders = assignedWorkOrders.filter(
    (w) => w.status === 'In Progress' || w.status === 'Ready for Production'
  );

  const currentShift = useMemo(() => {
    if (!currentUser) return undefined;
    return (
      data.shifts.find((s) => s.id === currentUser.assignedShiftId) ??
      data.shifts.find(
        (s) => s.plantId === currentUser.plantId && s.status === 'Active'
      )
    );
  }, [data.shifts, currentUser]);

  const ownEntries = useMemo(
    () =>
      sortProductionEntriesNewestFirst(
        data.productionEntries.filter(
          (e) =>
            currentUser &&
            e.operatorId === currentUser.id &&
            isDateInRange(e.entryDate, dateRange)
        )
      ),
    [data.productionEntries, currentUser, dateRange]
  );

  const todayTarget = currentShift?.targetUnits ?? 100;
  const completedQty = assignedWorkOrders.reduce((a, w) => a + w.goodQty, 0);
  const totalPlanned = assignedWorkOrders.reduce((a, w) => a + w.plannedQty, 0);
  const remainingQty = Math.max(0, totalPlanned - completedQty);

  const trendPoints = useMemo(
    () => buildProductionTrendPoints(ownEntries, 60),
    [ownEntries]
  );

  // Quick Production Entry modal state
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [selectedWOId, setSelectedWOId] = useState<string>('');
  const [producedQty, setProducedQty] = useState('');
  const [goodQty, setGoodQty] = useState('');
  const [rejectedQty, setRejectedQty] = useState('0');
  const [remarks, setRemarks] = useState('');
  const [entryError, setEntryError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const closeQuickEntry = () => {
    setEntryModalOpen(false);
    setSelectedWOId('');
    setProducedQty('');
    setGoodQty('');
    setRejectedQty('0');
    setRemarks('');
    setEntryError(null);
  };

  const openQuickEntry = (wo?: WorkOrder) => {
    setSelectedWOId(wo?.id ?? '');
    setProducedQty('');
    setGoodQty('');
    setRejectedQty('0');
    setRemarks('');
    setEntryError(null);
    setEntryModalOpen(true);
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const wo = actionableOrders.find((w) => w.id === selectedWOId);
    if (!wo) {
      setEntryError('Select an active work order (Ready for Production or In Progress).');
      return;
    }

    const cleanProduced = Number(producedQty);
    const cleanGood = Number(goodQty);
    const cleanRejected = Number(rejectedQty);
    if (
      producedQty.trim() === '' ||
      goodQty.trim() === '' ||
      rejectedQty.trim() === '' ||
      !Number.isFinite(cleanProduced) ||
      !Number.isFinite(cleanGood) ||
      !Number.isFinite(cleanRejected) ||
      cleanProduced < 0 ||
      cleanGood < 0 ||
      cleanRejected < 0
    ) {
      setEntryError('Quantities cannot be negative.');
      return;
    }
    if (cleanProduced <= 0) {
      setEntryError('Produced Quantity must be greater than zero.');
      return;
    }
    if (cleanGood + cleanRejected !== cleanProduced) {
      setEntryError(
        `Good (${cleanGood}) + Rejected (${cleanRejected}) must equal Produced (${cleanProduced}).`
      );
      return;
    }

    const res = recordProductionEntry({
      companyId: wo.companyId,
      plantId: wo.plantId,
      workOrderId: wo.id,
      workOrderNumber: wo.workOrderNumber,
      productId: wo.productId,
      productName: wo.productName,
      shiftId: wo.shiftId,
      shiftName: wo.shiftName,
      operatorId: currentUser.id,
      operatorName: currentUser.name,
      entryDate: getLocalIsoDate(),
      producedQty: cleanProduced,
      goodQty: cleanGood,
      rejectedQty: cleanRejected,
      remarks: remarks.trim() || 'Recorded via Operator Quick Production Entry.',
    });

    if (!res.ok) {
      setEntryError(res.error ?? 'Unable to record production entry.');
      return;
    }

    closeQuickEntry();
    setSuccessBanner(
      `Recorded ${cleanProduced} produced (${cleanGood} good, ${cleanRejected} rejected) on ${wo.workOrderNumber}.`
    );
  };

  return (
    <div className="space-y-6">
      {successBanner && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex flex-wrap items-center justify-between gap-3">
          <span>{successBanner}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/production-entries')}
              className="font-semibold text-emerald-900 underline cursor-pointer"
            >
              View in Production History
            </button>
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              className="text-emerald-700 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* 5 Clickable KPI Cards + Quick Action Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Assigned Work Orders"
          value={assignedWorkOrders.length}
          detail={`${actionableOrders.length} active or scheduled`}
          icon={<ClipboardList className="w-4 h-4" />}
          onClick={() => navigate('/work-orders')}
          actionLabel="View assigned WOs"
        />
        <StatCard
          label="Today's Target"
          value={formatNumber(todayTarget)}
          detail={currentShift?.name ?? 'Shift target'}
          icon={<Target className="w-4 h-4" />}
          onClick={() => navigate('/shifts')}
        />
        <StatCard
          label="Completed Quantity"
          value={formatNumber(completedQty)}
          detail="Good units recorded"
          tone="positive"
          icon={<CheckCircle2 className="w-4 h-4" />}
          onClick={() => navigate('/work-orders')}
        />
        <StatCard
          label="Remaining Quantity"
          value={formatNumber(remainingQty)}
          detail={`Of ${formatNumber(totalPlanned)} total planned`}
          tone={remainingQty > 0 ? 'warning' : 'positive'}
        />
        <StatCard
          label="Current Shift"
          value={currentShift?.name ?? 'Morning Shift'}
          detail={
            currentShift
              ? `${currentShift.startTime} – ${currentShift.endTime}`
              : 'Shift details'
          }
          icon={<Clock className="w-4 h-4" />}
          onClick={() => navigate('/shifts')}
          actionLabel="View shift details"
        />
        <div className="bg-[#0F2744] text-white rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-300">
              Quick Production Entry
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Log good and rejected units against your active work order.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            disabled={actionableOrders.length === 0}
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => openQuickEntry()}
          >
            Record Output
          </Button>
        </div>
      </div>

      {/* Main Content: Assigned Work Orders + Trend Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <Card
            className="h-full"
            title="My Assigned Work Orders"
            subtitle="Tap an order to record completed quantities directly"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/work-orders')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                All Assigned
              </Button>
            }
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Work Order</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Good / Target</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {assignedWorkOrders.map((wo) => (
                    <tr key={wo.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        {wo.workOrderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{wo.productName}</div>
                        <div className="text-xs text-slate-500">{wo.shiftName}</div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span className="font-semibold text-slate-900">
                          {formatNumber(wo.goodQty)}
                        </span>{' '}
                        <span className="text-slate-500">
                          / {formatNumber(wo.plannedQty)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={wo.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            wo.status !== 'In Progress' &&
                            wo.status !== 'Ready for Production'
                          }
                          onClick={() => openQuickEntry(wo)}
                        >
                          Log Qty
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="xl:col-span-5 flex flex-col gap-6">
          <Card
            title="My Daily Output Trend"
            subtitle="Good vs. rejected units across selected dates"
          >
            <ProductionTrendChart data={trendPoints} />
          </Card>

          <Card
            className="flex-1"
            title="Recent Production Entries"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/production-entries')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Full History
              </Button>
            }
          >
            <ul className="divide-y divide-slate-200 -my-2">
              {ownEntries.slice(0, 4).map((e) => {
                const timeStr = formatCreatedTime12h(e.createdAt);
                return (
                  <li key={e.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-medium text-slate-900">
                        {e.workOrderNumber} · {e.productName}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {formatDateShort(e.entryDate)}
                        {timeStr ? ` · ${timeStr}` : ''} · {e.remarks}
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="font-semibold text-emerald-700">
                        +{formatNumber(e.goodQty)} good
                      </div>
                      {e.rejectedQty > 0 && (
                        <div className="text-red-700">{formatNumber(e.rejectedQty)} rej</div>
                      )}
                    </div>
                  </li>
                );
              })}
              {ownEntries.length === 0 && (
                <li className="py-6 text-center text-xs text-slate-500">
                  No production entries recorded for the selected date filter.
                </li>
              )}
            </ul>
          </Card>
        </div>
      </div>

      {/* Quick Production Entry Modal */}
      <Modal
        open={entryModalOpen}
        onClose={closeQuickEntry}
        title="Quick Production Entry"
        subtitle="Good + Rejected quantity reconciles automatically with total output"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeQuickEntry}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="operator-quick-entry"
              variant="primary"
              size="sm"
              disabled={(Number(goodQty) || 0) + (Number(rejectedQty) || 0) <= 0}
            >
              Submit Output
            </Button>
          </>
        }
      >
        <form id="operator-quick-entry" onSubmit={handleSubmitEntry} autoComplete="off" className="space-y-4">
          {entryError && (
            <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {entryError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Active Work Order *
            </label>
            <select
              required
              value={selectedWOId}
              onChange={(e) => {
                setEntryError(null);
                setSelectedWOId(e.target.value);
              }}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
            >
              <option value="">Select Active Work Order</option>
              {actionableOrders.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.workOrderNumber} — {w.productName} ({w.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Produced Qty *
              </label>
              <input
                type="number"
                min={0}
                required
                value={producedQty}
                onChange={(e) => {
                  setEntryError(null);
                  setProducedQty(e.target.value);
                }}
                placeholder="e.g., 15"
                className="w-full h-11 px-3 text-base font-medium border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Good Qty *
              </label>
              <input
                type="number"
                min={0}
                required
                value={goodQty}
                onChange={(e) => {
                  setEntryError(null);
                  setGoodQty(e.target.value);
                }}
                placeholder="e.g., 15"
                className="w-full h-11 px-3 text-base font-medium border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rejected Qty *
              </label>
              <input
                type="number"
                min={0}
                required
                value={rejectedQty}
                onChange={(e) => {
                  setEntryError(null);
                  setRejectedQty(e.target.value);
                }}
                className="w-full h-11 px-3 text-base font-medium border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs flex items-center justify-between">
            <span className="text-slate-600">
              Good + Rejected vs. Produced ({formatNumber(Number(producedQty) || 0)})
            </span>
            <span
              className={`font-semibold tabular-nums ${
                (Number(goodQty) || 0) + (Number(rejectedQty) || 0) ===
                (Number(producedQty) || 0)
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              {formatNumber((Number(goodQty) || 0) + (Number(rejectedQty) || 0))} /{' '}
              {formatNumber(Number(producedQty) || 0)} units
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Shift Remarks
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional defect notes or batch observations..."
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
