import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { FinishedGood } from '../../types';
import { formatDateShort, formatNumber } from '../../utils/formatters';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const FinishedGoodsPage: React.FC = () => {
  const { data, selectedCompanyId, selectedPlantId } = useAppState();
  const [viewingFG, setViewingFG] = useState<FinishedGood | null>(null);

  const items = useMemo(
    () =>
      data.finishedGoods.filter(
        (f) =>
          f.companyId === selectedCompanyId &&
          (selectedPlantId === 'all' || f.plantId === selectedPlantId)
      ),
    [data.finishedGoods, selectedCompanyId, selectedPlantId]
  );

  const totalReleased = items.reduce((a, f) => a + f.availableReleasedQty, 0);
  const totalHeld = items.reduce((a, f) => a + f.heldQty, 0);
  const totalRejected = items.reduce((a, f) => a + f.rejectedQty, 0);

  const columns: DataColumn<FinishedGood>[] = [
    {
      key: 'batch',
      header: 'Batch / Lot',
      sortable: true,
      sortValue: (f) => f.batchNumber,
      render: (f) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {f.batchNumber}
          </div>
          <div className="text-[11px] text-slate-500">{f.sourceWorkOrderNumber}</div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Finished Product',
      sortable: true,
      sortValue: (f) => f.productName,
      render: (f) => (
        <div>
          <div className="font-medium text-slate-900">{f.productName}</div>
          <div className="text-xs text-slate-500">
            {f.productCode} · {f.warehouseBin}
          </div>
        </div>
      ),
    },
    {
      key: 'produced',
      header: 'Produced',
      align: 'right',
      render: (f) => formatNumber(f.producedQty),
    },
    {
      key: 'held',
      header: 'Held (Excluded)',
      align: 'right',
      render: (f) => (
        <span className={f.heldQty > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}>
          {formatNumber(f.heldQty)}
        </span>
      ),
    },
    {
      key: 'rejected',
      header: 'Rejected (Excluded)',
      align: 'right',
      render: (f) => (
        <span className={f.rejectedQty > 0 ? 'text-red-700' : 'text-slate-500'}>
          {formatNumber(f.rejectedQty)}
        </span>
      ),
    },
    {
      key: 'available',
      header: 'Available Released',
      align: 'right',
      sortable: true,
      sortValue: (f) => f.availableReleasedQty,
      render: (f) => (
        <span className="font-semibold text-emerald-700">
          {formatNumber(f.availableReleasedQty)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Release Status',
      render: (f) => <StatusBadge status={f.releaseStatus} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        metaText="Output · Quality-Gated Inventory"
        title="Finished Goods Management"
        description="Track completed product batches released after quality approval. Held or rejected units are strictly excluded from available stock."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Available Released Stock"
          value={formatNumber(totalReleased)}
          detail="Quality-approved units ready for dispatch"
          tone="positive"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Quality-Held Units"
          value={formatNumber(totalHeld)}
          detail="Excluded until QA disposition clears"
          tone={totalHeld > 0 ? 'warning' : 'neutral'}
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <StatCard
          label="Rejected Units"
          value={formatNumber(totalRejected)}
          detail="Permanently excluded from released stock"
          icon={<PackageCheck className="w-4 h-4" />}
        />
      </div>

      <DataTable
        rows={items}
        columns={columns}
        searchPlaceholder="Search finished goods by batch, product, or work order..."
        searchPredicate={(f, q) =>
          f.batchNumber.toLowerCase().includes(q) ||
          f.productName.toLowerCase().includes(q) ||
          f.sourceWorkOrderNumber.toLowerCase().includes(q)
        }
        filters={[
          {
            key: 'status',
            label: 'Release Status',
            options: [
              { label: 'Released', value: 'Released' },
              { label: 'Partial Hold', value: 'Partial Hold' },
              { label: 'Pending Quality', value: 'Pending Quality' },
            ],
            predicate: (f, v) => f.releaseStatus === v,
          },
        ]}
        onView={(f) => setViewingFG(f)}
      />

      <Drawer
        open={Boolean(viewingFG)}
        onClose={() => setViewingFG(null)}
        title={viewingFG?.productName ?? ''}
        subtitle={viewingFG?.batchNumber}
      >
        {viewingFG && (
          <div className="space-y-1">
            <DetailRow label="Product Code" value={viewingFG.productCode} />
            <DetailRow label="Source Work Order" value={viewingFG.sourceWorkOrderNumber} />
            <DetailRow
              label="Production Date"
              value={formatDateShort(viewingFG.productionDate)}
            />
            <DetailRow label="Warehouse Bin" value={viewingFG.warehouseBin} />
            <DetailRow label="Produced Qty" value={formatNumber(viewingFG.producedQty)} />
            <DetailRow
              label="Quality-Approved Qty"
              value={formatNumber(viewingFG.qualityApprovedQty)}
            />
            <DetailRow label="Held Qty (Excluded)" value={formatNumber(viewingFG.heldQty)} />
            <DetailRow
              label="Rejected Qty (Excluded)"
              value={formatNumber(viewingFG.rejectedQty)}
            />
            <DetailRow
              label="Available Released Stock"
              value={
                <span className="font-semibold text-emerald-700">
                  {formatNumber(viewingFG.availableReleasedQty)}
                </span>
              }
            />
            <DetailRow
              label="Release Status"
              value={<StatusBadge status={viewingFG.releaseStatus} />}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
};
