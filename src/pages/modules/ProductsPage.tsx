import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Layers,
  Package,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Trash2,
} from 'lucide-react';
import { getModuleAccess } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { BOM, BOMItem, Product } from '../../types';
import { formatINR, formatNumber, getLocalIsoDate } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataColumn, DataTable } from '../../components/ui/DataTable';
import { DetailRow } from '../../components/ui/DetailRow';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface BomDraftLine {
  key: string;
  rawMaterialId: string;
  qtyForBasis: string;
  wastagePct: string;
}

const COMMON_CATEGORIES = [
  'Electric Motors',
  'Industrial Pumps',
  'Flow Control Castings',
  'Sheet Metal Enclosures',
  'Power Transmission',
  'Precision Assemblies',
];

const COMMON_UOMS = ['Units', 'Nos', 'Sets', 'KG', 'Meters', 'Litres'];

function formatQty(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 1000) / 1000;
  return Number.isInteger(rounded)
    ? formatNumber(rounded)
    : rounded.toLocaleString('en-IN', { maximumFractionDigits: 3 });
}

export const ProductsPage: React.FC = () => {
  const {
    data,
    currentUser,
    selectedCompanyId,
    upsertProduct,
    deleteProduct,
    upsertBom,
    deleteBom,
  } = useAppState();

  const canManage = currentUser
    ? getModuleAccess(currentUser.role, 'products') === 'full'
    : false;

  const [activeTab, setActiveTab] = useState<'products' | 'bom'>('products');

  // Product state
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [drawerCalcQty, setDrawerCalcQty] = useState<number>(100);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [statusToggleProduct, setStatusToggleProduct] = useState<{
    product: Product;
    nextStatus: Product['status'];
  } | null>(null);

  const getEmptyProductForm = () => ({
    id: '',
    code: '',
    name: '',
    category: '',
    description: '',
    unit: '',
    standardProductionQty: '',
    standardCostInr: '',
    status: 'Active' as Product['status'],
  });

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productErrors, setProductErrors] = useState<Record<string, string>>({});
  const [productForm, setProductForm] = useState(getEmptyProductForm);

  // Company-scoped products, BOMs, and raw materials
  const products = useMemo(
    () => data.products.filter((p) => p.companyId === selectedCompanyId),
    [data.products, selectedCompanyId]
  );

  const companyBoms = useMemo(
    () => data.boms.filter((b) => b.companyId === selectedCompanyId),
    [data.boms, selectedCompanyId]
  );

  const companyRawMaterials = useMemo(
    () => data.rawMaterials.filter((rm) => rm.companyId === selectedCompanyId),
    [data.rawMaterials, selectedCompanyId]
  );

  // Aggregate raw material stock by code or id across plants in company for reference
  const materialStockById = useMemo(() => {
    const map = new Map<string, number>();
    companyRawMaterials.forEach((rm) => {
      map.set(rm.id, (map.get(rm.id) ?? 0) + rm.availableQty);
    });
    return map;
  }, [companyRawMaterials]);

  // BOM Section state
  const [selectedBomProductId, setSelectedBomProductId] = useState<string>(
    () => products[0]?.id ?? ''
  );
  const [calcProductionQty, setCalcProductionQty] = useState<string>('100');

  useEffect(() => {
    if (!products.some((p) => p.id === selectedBomProductId)) {
      const next = products[0];
      setSelectedBomProductId(next?.id ?? '');
      if (next) {
        setCalcProductionQty(String(next.standardProductionQty || 100));
      }
    }
  }, [products, selectedBomProductId]);

  const selectedBomProduct = useMemo(
    () => products.find((p) => p.id === selectedBomProductId) ?? null,
    [products, selectedBomProductId]
  );

  const activeProductBom = useMemo(
    () =>
      selectedBomProduct
        ? companyBoms.find((b) => b.productId === selectedBomProduct.id) ?? null
        : null,
    [companyBoms, selectedBomProduct]
  );

  const getEmptyBomForm = () => ({
    id: '',
    productId: '',
    version: 'v1.0',
    effectiveDate: getLocalIsoDate(),
    basisType: 'unit' as 'unit' | 'batch',
    basisQty: '1',
    status: 'Active' as BOM['status'],
    lines: [] as BomDraftLine[],
  });

  // BOM Builder Modal state
  const [bomModalOpen, setBomModalOpen] = useState(false);
  const [editingBom, setEditingBom] = useState<BOM | null>(null);
  const [deletingBom, setDeletingBom] = useState<BOM | null>(null);
  const [bomErrors, setBomErrors] = useState<{
    general?: string;
    productId?: string;
    version?: string;
    basisQty?: string;
    lines: Record<string, { rawMaterialId?: string; qty?: string }>;
  }>({ lines: {} });

  const [bomForm, setBomForm] = useState(getEmptyBomForm);

  // Quick Edit single BOM item inline modal/state
  const [inlineItemNotice, setInlineItemNotice] = useState<string | null>(null);

  // --- Product Handlers ---
  const closeProductModal = () => {
    setProductModalOpen(false);
    setEditingProduct(null);
    setProductErrors({});
    setProductForm(getEmptyProductForm());
  };

  const openAddProduct = () => {
    setEditingProduct(null);
    setProductErrors({});
    setProductForm({
      ...getEmptyProductForm(),
      id: `prd-${Date.now().toString().slice(-5)}`,
      code: `PRD-${100 + products.length + 1}`,
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProductErrors({});
    setProductForm({
      id: p.id,
      code: p.code,
      name: p.name,
      category: p.category,
      description: p.description,
      unit: p.unit,
      standardProductionQty: String(p.standardProductionQty ?? 50),
      standardCostInr: String(p.standardCostInr),
      status: p.status,
    });
    setProductModalOpen(true);
  };

  const validateProductForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!productForm.code.trim()) {
      errs.code = 'Product Code is required.';
    } else {
      const dupCode = products.some(
        (p) =>
          p.code.trim().toLowerCase() === productForm.code.trim().toLowerCase() &&
          p.id !== editingProduct?.id
      );
      if (dupCode) errs.code = 'Product Code already exists in this company.';
    }
    if (!productForm.name.trim()) errs.name = 'Product Name is required.';
    if (!productForm.category.trim()) errs.category = 'Product Category is required.';
    if (!productForm.unit.trim()) errs.unit = 'Unit of Measurement is required.';

    const stdQty = Number(productForm.standardProductionQty);
    if (!Number.isFinite(stdQty) || stdQty <= 0) {
      errs.standardProductionQty = 'Standard Production Quantity must be greater than 0.';
    }

    if (!productForm.description.trim()) {
      errs.description = 'Product description is required.';
    }

    setProductErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !validateProductForm()) return;

    const savedId = editingProduct?.id ?? productForm.id;
    upsertProduct({
      id: savedId,
      companyId: selectedCompanyId,
      code: productForm.code.trim().toUpperCase(),
      name: productForm.name.trim(),
      category: productForm.category.trim(),
      description: productForm.description.trim(),
      unit: productForm.unit.trim(),
      standardProductionQty: Number(productForm.standardProductionQty),
      standardCostInr: Math.max(0, Number(productForm.standardCostInr) || 0),
      status: productForm.status,
    });
    setSelectedBomProductId(savedId);
    closeProductModal();
  };

  const handleConfirmProductStatus = () => {
    if (!statusToggleProduct || !canManage) return;
    upsertProduct({
      ...statusToggleProduct.product,
      status: statusToggleProduct.nextStatus,
    });
  };

  // --- BOM Handlers ---
  const closeBomModal = () => {
    setBomModalOpen(false);
    setEditingBom(null);
    setBomErrors({ lines: {} });
    setBomForm(getEmptyBomForm());
  };

  const openCreateBomModal = (targetProductId?: string) => {
    // Validation: A product must exist before creating its BOM
    if (products.length === 0) return;

    const chosenProductId =
      targetProductId && products.some((p) => p.id === targetProductId)
        ? targetProductId
        : '';

    const existingBom = chosenProductId
      ? companyBoms.find((b) => b.productId === chosenProductId)
      : undefined;
    if (existingBom) {
      openEditBomModal(existingBom);
      return;
    }

    setEditingBom(null);
    setBomErrors({ lines: {} });
    setBomForm({
      ...getEmptyBomForm(),
      id: `bom-${Date.now().toString().slice(-5)}`,
      productId: chosenProductId,
      lines: [
        {
          key: `line-${Date.now()}`,
          rawMaterialId: '',
          qtyForBasis: '',
          wastagePct: '0',
        },
      ],
    });
    setBomModalOpen(true);
  };

  const openEditBomModal = (bom: BOM) => {
    const basis = bom.basisQty && bom.basisQty > 1 ? bom.basisQty : 1;
    setEditingBom(bom);
    setBomErrors({ lines: {} });
    setBomForm({
      id: bom.id,
      productId: bom.productId,
      version: bom.version,
      effectiveDate: bom.effectiveDate,
      basisType: basis > 1 ? 'batch' : 'unit',
      basisQty: String(basis),
      status: bom.status,
      lines: bom.items.map((item, idx) => ({
        key: `line-${item.rawMaterialId}-${idx}`,
        rawMaterialId: item.rawMaterialId,
        qtyForBasis: String(Math.round(item.qtyPerUnit * basis * 1000) / 1000),
        wastagePct: String(item.wastagePct),
      })),
    });
    setBomModalOpen(true);
  };

  const addBomDraftLine = () => {
    const usedIds = new Set(bomForm.lines.map((l) => l.rawMaterialId));
    const nextAvailable = companyRawMaterials.find((rm) => !usedIds.has(rm.id));
    setBomForm((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          key: `line-${Date.now()}-${prev.lines.length}`,
          rawMaterialId: nextAvailable?.id ?? '',
          qtyForBasis: '1',
          wastagePct: '0',
        },
      ],
    }));
  };

  const updateBomDraftLine = (
    key: string,
    patch: Partial<Pick<BomDraftLine, 'rawMaterialId' | 'qtyForBasis' | 'wastagePct'>>
  ) => {
    setBomForm((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }));
  };

  const removeBomDraftLine = (key: string) => {
    setBomForm((prev) => ({
      ...prev,
      lines: prev.lines.filter((line) => line.key !== key),
    }));
  };

  const validateAndSaveBom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;

    const lineErrors: Record<string, { rawMaterialId?: string; qty?: string }> = {};
    let generalError: string | undefined;
    let productError: string | undefined;
    let versionError: string | undefined;
    let basisQtyError: string | undefined;

    // Rule 1: A product must exist before creating its BOM
    const targetProduct = products.find((p) => p.id === bomForm.productId);
    if (!targetProduct) {
      productError = 'A valid existing product must be selected before creating a BOM.';
    }

    if (!bomForm.version.trim()) {
      versionError = 'BOM version is required.';
    }

    const numericBasis =
      bomForm.basisType === 'unit' ? 1 : Number(bomForm.basisQty);
    if (!Number.isFinite(numericBasis) || numericBasis <= 0) {
      basisQtyError = 'Batch basis quantity must be greater than 0.';
    }

    // Rule 2: At least one raw material is required
    if (bomForm.lines.length === 0) {
      generalError = 'At least one raw material is required in a Bill of Materials.';
    }

    // Rule 3 & 4: Quantity > 0 and no duplicate raw material entries
    const seenMaterials = new Set<string>();
    bomForm.lines.forEach((line) => {
      const errs: { rawMaterialId?: string; qty?: string } = {};
      if (!line.rawMaterialId) {
        errs.rawMaterialId = 'Select a raw material.';
      } else if (seenMaterials.has(line.rawMaterialId)) {
        errs.rawMaterialId = 'Duplicate material entries are not allowed in the same BOM.';
      } else {
        seenMaterials.add(line.rawMaterialId);
      }

      const q = Number(line.qtyForBasis);
      if (!Number.isFinite(q) || q <= 0) {
        errs.qty = 'Quantity must be greater than zero.';
      }

      if (errs.rawMaterialId || errs.qty) {
        lineErrors[line.key] = errs;
      }
    });

    const hasErrors =
      Boolean(generalError) ||
      Boolean(productError) ||
      Boolean(versionError) ||
      Boolean(basisQtyError) ||
      Object.keys(lineErrors).length > 0;

    setBomErrors({
      general: generalError,
      productId: productError,
      version: versionError,
      basisQty: basisQtyError,
      lines: lineErrors,
    });

    if (hasErrors || !targetProduct) return;

    const items: BOMItem[] = bomForm.lines.map((line) => {
      const mat = companyRawMaterials.find((rm) => rm.id === line.rawMaterialId)!;
      const qtyPerUnit = Number(line.qtyForBasis) / numericBasis;
      return {
        rawMaterialId: mat.id,
        rawMaterialCode: mat.code,
        rawMaterialName: mat.name,
        qtyPerUnit: Math.round(qtyPerUnit * 10000) / 10000,
        unit: mat.baseUnit,
        wastagePct: Math.max(0, Number(line.wastagePct) || 0),
        unitRateInr: mat.unitCostInr,
      };
    });

    upsertBom({
      id: editingBom?.id ?? bomForm.id,
      companyId: selectedCompanyId,
      productId: targetProduct.id,
      version: bomForm.version.trim(),
      effectiveDate: bomForm.effectiveDate,
      basisQty: numericBasis,
      status: bomForm.status,
      items,
    });

    setSelectedBomProductId(targetProduct.id);
    setCalcProductionQty(String(targetProduct.standardProductionQty || 100));
    setInlineItemNotice(null);
    closeBomModal();
  };

  const handleRemoveInlineBomItem = (bom: BOM, rawMaterialId: string) => {
    if (!canManage) return;
    if (bom.items.length <= 1) {
      setInlineItemNotice(
        'Cannot remove the last raw material. At least one raw material is required in a BOM.'
      );
      return;
    }
    setInlineItemNotice(null);
    upsertBom({
      ...bom,
      items: bom.items.filter((item) => item.rawMaterialId !== rawMaterialId),
    });
  };

  // --- Columns & Derived Metrics ---
  const categoryFilterOptions = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return unique.map((cat) => ({ label: cat, value: cat }));
  }, [products]);

  const productColumns: DataColumn<Product>[] = [
    {
      key: 'code',
      header: 'Product ID / Code',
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
      header: 'Product Name & Category',
      sortable: true,
      sortValue: (p) => p.name,
      render: (p) => (
        <div>
          <div className="font-medium text-slate-900">{p.name}</div>
          <div className="text-xs text-slate-500">{p.category}</div>
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'UOM',
      render: (p) => <span className="text-xs text-slate-700">{p.unit}</span>,
    },
    {
      key: 'stdQty',
      header: 'Std. Prod. Qty',
      align: 'right',
      sortable: true,
      sortValue: (p) => p.standardProductionQty,
      render: (p) => (
        <span className="tabular-nums font-medium text-slate-900">
          {formatNumber(p.standardProductionQty)} {p.unit}
        </span>
      ),
    },
    {
      key: 'bom',
      header: 'Bill of Materials',
      render: (p) => {
        const bom = companyBoms.find((b) => b.productId === p.id);
        return bom ? (
          <button
            type="button"
            onClick={() => {
              setSelectedBomProductId(p.id);
              setCalcProductionQty(String(p.standardProductionQty || 100));
              setActiveTab('bom');
            }}
            className="text-left text-xs font-medium text-[#0F2744] hover:underline cursor-pointer"
          >
            {bom.version} ({bom.items.length} materials)
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSelectedBomProductId(p.id);
              setActiveTab('bom');
            }}
            className="text-left text-xs text-amber-700 hover:underline cursor-pointer"
          >
            No BOM configured
          </button>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (p) => p.status,
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  const viewingBom = viewingProduct
    ? companyBoms.find((b) => b.productId === viewingProduct.id)
    : undefined;

  const numericCalcQty = Math.max(0, Number(calcProductionQty) || 0);
  const bomModalProduct = products.find((p) => p.id === bomForm.productId);

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={
          canManage
            ? 'Product Setup · Catalogue & Bill of Materials'
            : 'Product Setup · Read-Only View'
        }
        title="Product Management & BOM"
        description="Manage product master specifications, standard production quantities, and multi-material Bills of Materials."
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={activeTab === 'products' ? 'primary' : 'outline'}
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={openAddProduct}
              >
                Add Product
              </Button>
              <Button
                variant={activeTab === 'bom' ? 'primary' : 'outline'}
                size="sm"
                leftIcon={<Layers className="w-4 h-4" />}
                disabled={products.length === 0}
                title={
                  products.length === 0
                    ? 'Create a product first before configuring a BOM'
                    : 'Create or edit a Bill of Materials'
                }
                onClick={() => {
                  setActiveTab('bom');
                  openCreateBomModal(selectedBomProductId);
                }}
              >
                {activeProductBom && activeTab === 'bom' ? 'Edit BOM' : 'Create / Edit BOM'}
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Products in Catalogue"
          value={products.length}
          detail={`${products.filter((p) => p.status === 'Active').length} active · ${
            products.filter((p) => p.status === 'Inactive').length
          } inactive`}
          icon={<Package className="w-4 h-4" />}
          onClick={() => setActiveTab('products')}
          actionLabel="View products"
        />
        <StatCard
          label="Configured BOMs"
          value={companyBoms.length}
          detail={`${products.filter((p) => !companyBoms.some((b) => b.productId === p.id)).length} products pending BOM`}
          tone="positive"
          icon={<Layers className="w-4 h-4" />}
          onClick={() => setActiveTab('bom')}
          actionLabel="Open BOM builder"
        />
        <StatCard
          label="BOM Material Lines"
          value={companyBoms.reduce((sum, b) => sum + b.items.length, 0)}
          detail={`${companyRawMaterials.length} raw materials available in company`}
          icon={<Calculator className="w-4 h-4" />}
        />
      </div>

      {/* Segmented Tabs inside Product Management */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'products'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('bom')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'bom'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Bill of Materials ({companyBoms.length})
        </button>
      </div>

      {activeTab === 'products' ? (
        <DataTable
          rows={products}
          columns={productColumns}
          searchPlaceholder="Search products by ID, code, name, category, or description..."
          searchPredicate={(p, q) =>
            p.id.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
          }
          filters={[
            {
              key: 'category',
              label: 'Category',
              options: categoryFilterOptions,
              predicate: (p, v) => p.category === v,
            },
            {
              key: 'status',
              label: 'Status',
              options: [
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' },
              ],
              predicate: (p, v) => p.status === v,
            },
          ]}
          onView={(p) => {
            setViewingProduct(p);
            setDrawerCalcQty(p.standardProductionQty || 100);
          }}
          onEdit={canManage ? openEditProduct : undefined}
          onDelete={canManage ? (p) => setDeletingProduct(p) : undefined}
          renderExtraActions={
            canManage
              ? (p) => {
                  const isActive = p.status === 'Active';
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        setStatusToggleProduct({
                          product: p,
                          nextStatus: isActive ? 'Inactive' : 'Active',
                        })
                      }
                      title={isActive ? 'Deactivate product' : 'Activate product'}
                      aria-label={isActive ? 'Deactivate product' : 'Activate product'}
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
      ) : products.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title="A product must exist before creating a BOM"
            description="No products are configured for the selected company yet. Create a product first to define its Bill of Materials."
            action={
              canManage ? (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={openAddProduct}
                >
                  Create First Product
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Product Selector & BOM Overview Bar */}
          <Card
            title="BOM Configuration & Material Requirements"
            subtitle="Select a product to define its Bill of Materials and calculate material quantities for any production run"
            action={
              canManage && selectedBomProduct ? (
                <div className="flex flex-wrap items-center gap-2">
                  {activeProductBom ? (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Pencil className="w-3.5 h-3.5" />}
                        onClick={() => openEditBomModal(activeProductBom)}
                      >
                        Edit BOM / Add Materials
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={() => setDeletingBom(activeProductBom)}
                      >
                        Delete BOM
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Plus className="w-4 h-4" />}
                      onClick={() => openCreateBomModal(selectedBomProduct.id)}
                    >
                      Create BOM for Product
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select Product
                </label>
                <select
                  value={selectedBomProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedBomProductId(nextId);
                    setInlineItemNotice(null);
                    const found = products.find((p) => p.id === nextId);
                    if (found) {
                      setCalcProductionQty(String(found.standardProductionQty || 100));
                    }
                  }}
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
                >
                  {products.map((p) => {
                    const hasBom = companyBoms.some((b) => b.productId === p.id);
                    return (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name} {hasBom ? '(BOM Ready)' : '(No BOM)'}
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedBomProduct && (
                <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div>
                    <div className="text-slate-500">Category</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {selectedBomProduct.category}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Unit of Measure</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {selectedBomProduct.unit}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Std. Prod. Qty</div>
                    <div className="font-medium text-slate-900 tabular-nums mt-0.5">
                      {formatNumber(selectedBomProduct.standardProductionQty)}{' '}
                      {selectedBomProduct.unit}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">BOM Version & Status</div>
                    <div className="font-medium text-slate-900 mt-0.5 flex items-center gap-1.5">
                      {activeProductBom ? (
                        <>
                          <span>{activeProductBom.version}</span>
                          <StatusBadge status={activeProductBom.status} />
                        </>
                      ) : (
                        <span className="text-amber-700">Not Configured</span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {!activeProductBom ? (
            <Card>
              <EmptyState
                icon={<Layers className="w-5 h-5" />}
                title={`No Bill of Materials for ${selectedBomProduct?.name ?? 'Selected Product'}`}
                description="Define the raw materials and required quantities needed to manufacture one unit or batch of this product."
                action={
                  canManage && selectedBomProduct ? (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Plus className="w-4 h-4" />}
                      onClick={() => openCreateBomModal(selectedBomProduct.id)}
                    >
                      Create BOM
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left: BOM Recipe Items */}
              <div className="xl:col-span-6">
                <Card
                  title={`BOM Recipe (${activeProductBom.version})`}
                  subtitle={`Effective ${activeProductBom.effectiveDate} · Quantities shown per 1 ${
                    selectedBomProduct?.unit ?? 'Unit'
                  }${
                    activeProductBom.basisQty && activeProductBom.basisQty > 1
                      ? ` (defined on ${activeProductBom.basisQty}-unit batch basis)`
                      : ''
                  }`}
                  className="h-full"
                  action={
                    canManage ? (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => openEditBomModal(activeProductBom)}
                      >
                        Edit / Add Material
                      </Button>
                    ) : undefined
                  }
                >
                  <div className="h-full flex flex-col justify-between gap-3">
                    <div className="space-y-3">
                      {inlineItemNotice && (
                        <div className="flex items-center gap-2 p-2.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{inlineItemNotice}</span>
                        </div>
                      )}

                      <div className="border border-slate-200 rounded-lg overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <tr>
                              <th className="px-3 py-2.5 font-semibold">Raw Material</th>
                              <th className="px-3 py-2.5 font-semibold text-right">
                                Required Qty / {selectedBomProduct?.unit ?? 'Unit'}
                              </th>
                              <th className="px-3 py-2.5 font-semibold text-right">Wastage</th>
                              <th className="px-3 py-2.5 font-semibold text-right">Est. Rate</th>
                              {canManage && (
                                <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {activeProductBom.items.map((item) => (
                              <tr key={item.rawMaterialId} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2.5">
                                  <div className="font-medium text-slate-900">
                                    {item.rawMaterialName}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-500">
                                    {item.rawMaterialCode}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                                  {formatQty(item.qtyPerUnit)} {item.unit}
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                                  {item.wastagePct}%
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                                  {formatINR(item.unitRateInr)}
                                </td>
                                {canManage && (
                                  <td className="px-3 py-2.5 text-right">
                                    <div className="inline-flex items-center justify-end gap-1">
                                      <button
                                        type="button"
                                        onClick={() => openEditBomModal(activeProductBom)}
                                        title="Edit BOM item"
                                        className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveInlineBomItem(
                                            activeProductBom,
                                            item.rawMaterialId
                                          )
                                        }
                                        title="Remove material from BOM"
                                        className="p-1 text-slate-500 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>
                        Total Components:{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {activeProductBom.items.length}
                        </strong>
                      </span>
                      <span>
                        Est. Material Cost / {selectedBomProduct?.unit ?? 'Unit'}:{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {formatINR(
                            activeProductBom.items.reduce(
                              (sum, item) => sum + item.qtyPerUnit * item.unitRateInr,
                              0
                            )
                          )}
                        </strong>
                      </span>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Right: Automatic Material Requirements Calculator */}
              <div className="xl:col-span-6">
                <Card
                  title="Automatic Material Requirements Calculator"
                  subtitle={`Calculates exact raw material quantities for any production quantity of ${
                    selectedBomProduct?.name ?? 'Product'
                  }`}
                  className="h-full"
                >
                  <div className="h-full flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-end justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <div className="w-full sm:w-48">
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Production Quantity ({selectedBomProduct?.unit ?? 'Units'})
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={calcProductionQty}
                            onChange={(e) => setCalcProductionQty(e.target.value)}
                            className="w-full h-9 px-3 text-sm font-semibold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 mr-1">Quick set:</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCalcProductionQty('1')}
                          >
                            1 {selectedBomProduct?.unit ?? 'Unit'}
                          </Button>
                          {selectedBomProduct && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setCalcProductionQty(
                                  String(selectedBomProduct.standardProductionQty)
                                )
                              }
                            >
                              Std ({selectedBomProduct.standardProductionQty})
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCalcProductionQty('100')}
                          >
                            100
                          </Button>
                        </div>
                      </div>

                      <div className="border border-slate-200 rounded-lg overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <tr>
                              <th className="px-3 py-2.5 font-semibold">Raw Material</th>
                              <th className="px-3 py-2.5 font-semibold text-right">
                                Per 1 {selectedBomProduct?.unit ?? 'Unit'}
                              </th>
                              <th className="px-3 py-2.5 font-semibold text-right">
                                Total Required ({formatNumber(numericCalcQty)})
                              </th>
                              <th className="px-3 py-2.5 font-semibold text-right">
                                With Wastage
                              </th>
                              <th className="px-3 py-2.5 font-semibold text-right">
                                Available Stock
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {activeProductBom.items.map((item) => {
                              const netRequired = item.qtyPerUnit * numericCalcQty;
                              const withWastage =
                                netRequired * (1 + (item.wastagePct || 0) / 100);
                              const available =
                                materialStockById.get(item.rawMaterialId) ?? 0;
                              const hasShortage = available < withWastage;

                              return (
                                <tr key={item.rawMaterialId} className="hover:bg-slate-50/70">
                                  <td className="px-3 py-2.5">
                                    <div className="font-medium text-slate-900">
                                      {item.rawMaterialName}
                                    </div>
                                    <div className="font-mono text-[11px] text-slate-500">
                                      {item.rawMaterialCode}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                                    {formatQty(item.qtyPerUnit)} {item.unit}
                                  </td>
                                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-[#0F2744]">
                                    {formatQty(netRequired)} {item.unit}
                                  </td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                                    {formatQty(withWastage)} {item.unit}
                                  </td>
                                  <td className="px-3 py-2.5 text-right tabular-nums">
                                    <span
                                      className={
                                        hasShortage
                                          ? 'font-semibold text-red-700'
                                          : 'font-medium text-emerald-700'
                                      }
                                    >
                                      {formatQty(available)} {item.unit}
                                    </span>
                                    {hasShortage && (
                                      <div className="text-[11px] text-red-600">
                                        Short {formatQty(withWastage - available)} {item.unit}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>
                        Formula:{' '}
                        <span className="font-mono text-slate-800">
                          Required = Qty per Unit × {formatNumber(numericCalcQty)}
                        </span>
                      </span>
                      <span>
                        Est. Total Material Value:{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {formatINR(
                            activeProductBom.items.reduce(
                              (sum, item) =>
                                sum + item.qtyPerUnit * numericCalcQty * item.unitRateInr,
                              0
                            )
                          )}
                        </strong>
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Product & BOM View Drawer */}
      <Drawer
        open={Boolean(viewingProduct)}
        onClose={() => {
          setViewingProduct(null);
          setDrawerCalcQty(100);
        }}
        title={viewingProduct?.name ?? ''}
        subtitle={`${viewingProduct?.id ?? ''} · ${viewingProduct?.code ?? ''}`}
        footer={
          canManage && viewingProduct ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewingProduct;
                  setViewingProduct(null);
                  openEditProduct(target);
                }}
              >
                Edit Product
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewingProduct;
                  setViewingProduct(null);
                  setSelectedBomProductId(target.id);
                  setCalcProductionQty(String(target.standardProductionQty || 100));
                  setActiveTab('bom');
                }}
              >
                Manage BOM
              </Button>
              <Button
                variant={viewingProduct.status === 'Active' ? 'danger' : 'primary'}
                size="sm"
                onClick={() => {
                  const target = viewingProduct;
                  setViewingProduct(null);
                  setStatusToggleProduct({
                    product: target,
                    nextStatus: target.status === 'Active' ? 'Inactive' : 'Active',
                  });
                }}
              >
                {viewingProduct.status === 'Active' ? 'Deactivate' : 'Activate'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {viewingProduct && (
          <div className="space-y-6">
            <div className="space-y-1">
              <DetailRow label="Product ID" value={viewingProduct.id} />
              <DetailRow label="Product Code" value={viewingProduct.code} />
              <DetailRow label="Product Name" value={viewingProduct.name} />
              <DetailRow label="Product Category" value={viewingProduct.category} />
              <DetailRow label="Unit of Measurement" value={viewingProduct.unit} />
              <DetailRow
                label="Std. Production Qty"
                value={`${formatNumber(viewingProduct.standardProductionQty)} ${viewingProduct.unit}`}
              />
              <DetailRow
                label="Est. Standard Cost"
                value={formatINR(viewingProduct.standardCostInr)}
              />
              <DetailRow
                label="Status"
                value={<StatusBadge status={viewingProduct.status} />}
              />
              <DetailRow label="Description" value={viewingProduct.description} />
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Bill of Materials ({viewingBom?.version ?? 'Not Configured'})
                </h3>
                {viewingBom && (
                  <div className="flex items-center gap-2 text-xs">
                    <label className="text-slate-600">Calc Qty:</label>
                    <input
                      type="number"
                      min={1}
                      value={drawerCalcQty}
                      onChange={(e) =>
                        setDrawerCalcQty(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-20 h-7 px-2 text-xs font-semibold tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                )}
              </div>

              {viewingBom ? (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Material</th>
                        <th className="px-3 py-2 text-right">Qty / Unit</th>
                        <th className="px-3 py-2 text-right">
                          For {formatNumber(drawerCalcQty)} {viewingProduct.unit}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {viewingBom.items.map((item) => (
                        <tr key={item.rawMaterialId}>
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-900">
                              {item.rawMaterialName}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {item.rawMaterialCode}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatQty(item.qtyPerUnit)} {item.unit}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums font-semibold text-[#0F2744]">
                            {formatQty(item.qtyPerUnit * drawerCalcQty)} {item.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-xs text-slate-500 space-y-2">
                  <p>No BOM has been defined for this product yet.</p>
                  {canManage && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => {
                        const targetId = viewingProduct.id;
                        setViewingProduct(null);
                        setActiveTab('bom');
                        openCreateBomModal(targetId);
                      }}
                    >
                      Create BOM Now
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Product Modal */}
      <Modal
        open={productModalOpen}
        onClose={closeProductModal}
        title={editingProduct ? `Edit Product · ${editingProduct.code}` : 'Create Product'}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeProductModal}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" variant="primary" size="sm">
              {editingProduct ? 'Save Changes' : 'Create Product'}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={saveProduct} noValidate autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Product ID
              </label>
              <input
                disabled
                value={productForm.id}
                className="w-full h-9 px-3 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Product Code *
              </label>
              <input
                value={productForm.code}
                onChange={(e) => setProductForm({ ...productForm, code: e.target.value })}
                placeholder="e.g., PRD-MTR-05"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {productErrors.code && (
                <p className="text-[11px] text-red-600 mt-1">{productErrors.code}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={productForm.status}
                onChange={(e) =>
                  setProductForm({
                    ...productForm,
                    status: e.target.value as Product['status'],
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
                Product Name *
              </label>
              <input
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                placeholder="e.g., Electric Motor 3 HP"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {productErrors.name && (
                <p className="text-[11px] text-red-600 mt-1">{productErrors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Product Category *
              </label>
              <input
                list="product-categories"
                value={productForm.category}
                onChange={(e) =>
                  setProductForm({ ...productForm, category: e.target.value })
                }
                placeholder="e.g., Electric Motors"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="product-categories">
                {COMMON_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              {productErrors.category && (
                <p className="text-[11px] text-red-600 mt-1">{productErrors.category}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit of Measurement *
              </label>
              <input
                list="product-uoms"
                value={productForm.unit}
                onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                placeholder="Units"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="product-uoms">
                {COMMON_UOMS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
              {productErrors.unit && (
                <p className="text-[11px] text-red-600 mt-1">{productErrors.unit}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Std. Production Qty *
              </label>
              <input
                type="number"
                min={1}
                value={productForm.standardProductionQty}
                onChange={(e) =>
                  setProductForm({ ...productForm, standardProductionQty: e.target.value })
                }
                placeholder="e.g., 50"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
              {productErrors.standardProductionQty && (
                <p className="text-[11px] text-red-600 mt-1">
                  {productErrors.standardProductionQty}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Est. Unit Cost (INR)
              </label>
              <input
                type="number"
                min={0}
                value={productForm.standardCostInr}
                onChange={(e) =>
                  setProductForm({ ...productForm, standardCostInr: e.target.value })
                }
                placeholder="e.g., 4500"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description *
            </label>
            <textarea
              rows={2}
              value={productForm.description}
              onChange={(e) =>
                setProductForm({ ...productForm, description: e.target.value })
              }
              placeholder="Technical specification, frame size, rating, or finish details"
              className="w-full p-2.5 text-sm border border-slate-300 rounded-lg"
            />
            {productErrors.description && (
              <p className="text-[11px] text-red-600 mt-1">{productErrors.description}</p>
            )}
          </div>
        </form>
      </Modal>

      {/* Create / Edit BOM Modal */}
      <Modal
        open={bomModalOpen}
        onClose={closeBomModal}
        title={
          editingBom
            ? `Edit Bill of Materials · ${bomModalProduct?.name ?? ''}`
            : 'Create Bill of Materials (BOM)'
        }
        maxWidthClass="max-w-3xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeBomModal}>
              Cancel
            </Button>
            <Button type="submit" form="bom-form" variant="primary" size="sm">
              {editingBom ? 'Save BOM Changes' : 'Create BOM'}
            </Button>
          </>
        }
      >
        <form id="bom-form" onSubmit={validateAndSaveBom} noValidate autoComplete="off" className="space-y-4">
          {bomErrors.general && (
            <div className="flex items-center gap-2 p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{bomErrors.general}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Product *
              </label>
              <select
                disabled={Boolean(editingBom)}
                value={bomForm.productId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const existing = companyBoms.find((b) => b.productId === nextId);
                  if (existing && !editingBom) {
                    openEditBomModal(existing);
                  } else {
                    setBomForm({ ...bomForm, productId: nextId });
                  }
                }}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              >
                <option value="">Select Product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
              {bomErrors.productId && (
                <p className="text-[11px] text-red-600 mt-1">{bomErrors.productId}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                BOM Version *
              </label>
              <input
                value={bomForm.version}
                onChange={(e) => setBomForm({ ...bomForm, version: e.target.value })}
                placeholder="v1.0"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              {bomErrors.version && (
                <p className="text-[11px] text-red-600 mt-1">{bomErrors.version}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                BOM Status
              </label>
              <select
                value={bomForm.status}
                onChange={(e) =>
                  setBomForm({ ...bomForm, status: e.target.value as BOM['status'] })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Effective Date
              </label>
              <input
                type="date"
                value={bomForm.effectiveDate}
                onChange={(e) =>
                  setBomForm({ ...bomForm, effectiveDate: e.target.value })
                }
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Quantity Basis
              </label>
              <select
                value={bomForm.basisType}
                onChange={(e) => {
                  const nextType = e.target.value as 'unit' | 'batch';
                  setBomForm({
                    ...bomForm,
                    basisType: nextType,
                    basisQty:
                      nextType === 'unit'
                        ? '1'
                        : String(bomModalProduct?.standardProductionQty || 50),
                  });
                }}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              >
                <option value="unit">Per 1 {bomModalProduct?.unit ?? 'Unit'}</option>
                <option value="batch">Per Production Batch</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Basis Quantity ({bomModalProduct?.unit ?? 'Units'})
              </label>
              <input
                type="number"
                min={1}
                disabled={bomForm.basisType === 'unit'}
                value={bomForm.basisQty}
                onChange={(e) => setBomForm({ ...bomForm, basisQty: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 tabular-nums"
              />
              {bomErrors.basisQty && (
                <p className="text-[11px] text-red-600 mt-1">{bomErrors.basisQty}</p>
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold text-slate-900">
                  Raw Material Components ({bomForm.lines.length})
                </h4>
                <p className="text-[11px] text-slate-500">
                  Specify required quantity per{' '}
                  {bomForm.basisType === 'unit'
                    ? `1 ${bomModalProduct?.unit ?? 'Unit'}`
                    : `${bomForm.basisQty || 1} ${bomModalProduct?.unit ?? 'Units'}`}
                  . Duplicate materials are blocked.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={companyRawMaterials.length === 0}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={addBomDraftLine}
              >
                Add Raw Material
              </Button>
            </div>

            {companyRawMaterials.length === 0 && (
              <div className="p-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  No raw materials are registered for this company yet. Ask the Store &amp;
                  Procurement Manager to create raw materials under{' '}
                  <strong>Raw Materials &amp; Inventory</strong> before building a BOM.
                </span>
              </div>
            )}

            {bomForm.lines.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
                No raw materials added yet. Click &ldquo;Add Raw Material&rdquo; to begin.
              </div>
            ) : (
              <div className="space-y-2">
                {bomForm.lines.map((line, index) => {
                  const selectedMat = companyRawMaterials.find(
                    (rm) => rm.id === line.rawMaterialId
                  );
                  const lineErr = bomErrors.lines[line.key];
                  const usedInOtherRows = new Set(
                    bomForm.lines
                      .filter((other) => other.key !== line.key && other.rawMaterialId)
                      .map((other) => other.rawMaterialId)
                  );
                  const basisNum =
                    bomForm.basisType === 'unit'
                      ? 1
                      : Math.max(1, Number(bomForm.basisQty) || 1);
                  const perUnitPreview =
                    (Number(line.qtyForBasis) || 0) / basisNum;

                  return (
                    <div
                      key={line.key}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                        <div className="sm:col-span-6">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Raw Material #{index + 1} *
                          </label>
                          <select
                            value={line.rawMaterialId}
                            onChange={(e) =>
                              updateBomDraftLine(line.key, {
                                rawMaterialId: e.target.value,
                              })
                            }
                            className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="">Select raw material...</option>
                            {companyRawMaterials.map((rm) => {
                              const isDuplicate = usedInOtherRows.has(rm.id);
                              return (
                                <option
                                  key={rm.id}
                                  value={rm.id}
                                  disabled={isDuplicate}
                                >
                                  {rm.code} — {rm.name} ({rm.baseUnit})
                                  {isDuplicate ? ' [Already added]' : ''}
                                </option>
                              );
                            })}
                          </select>
                          {lineErr?.rawMaterialId && (
                            <p className="text-[11px] text-red-600 mt-1">
                              {lineErr.rawMaterialId}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Required Qty ({selectedMat?.baseUnit ?? 'Unit'}) *
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.qtyForBasis}
                            onChange={(e) =>
                              updateBomDraftLine(line.key, {
                                qtyForBasis: e.target.value,
                              })
                            }
                            className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                          />
                          {lineErr?.qty && (
                            <p className="text-[11px] text-red-600 mt-1">
                              {lineErr.qty}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Wastage %
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={line.wastagePct}
                            onChange={(e) =>
                              updateBomDraftLine(line.key, {
                                wastagePct: e.target.value,
                              })
                            }
                            className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                          />
                        </div>

                        <div className="sm:col-span-1 flex sm:justify-end pt-5">
                          <button
                            type="button"
                            onClick={() => removeBomDraftLine(line.key)}
                            title="Remove material"
                            aria-label="Remove material"
                            className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {selectedMat && bomModalProduct && (
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Per 1 {bomModalProduct.unit}:{' '}
                            <strong className="text-slate-800 tabular-nums">
                              {formatQty(perUnitPreview)} {selectedMat.baseUnit}
                            </strong>
                          </span>
                          <span>
                            For Std Batch ({bomModalProduct.standardProductionQty}{' '}
                            {bomModalProduct.unit}):{' '}
                            <strong className="text-slate-800 tabular-nums">
                              {formatQty(
                                perUnitPreview * bomModalProduct.standardProductionQty
                              )}{' '}
                              {selectedMat.baseUnit}
                            </strong>
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Activate / Deactivate Product Confirmation */}
      <ConfirmDialog
        open={Boolean(statusToggleProduct)}
        onClose={() => setStatusToggleProduct(null)}
        onConfirm={handleConfirmProductStatus}
        title={`${
          statusToggleProduct?.nextStatus === 'Active' ? 'Activate' : 'Deactivate'
        } Product?`}
        description={`Set "${statusToggleProduct?.product.name}" (${statusToggleProduct?.product.code}) status to ${statusToggleProduct?.nextStatus}?`}
        confirmLabel={
          statusToggleProduct?.nextStatus === 'Active' ? 'Activate' : 'Deactivate'
        }
        destructive={statusToggleProduct?.nextStatus === 'Inactive'}
      />

      {/* Delete Product Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={() => deletingProduct && deleteProduct(deletingProduct.id)}
        title="Delete Product?"
        description={`Remove "${deletingProduct?.name}" and its linked BOM from the catalogue?`}
        confirmLabel="Delete"
        destructive
      />

      {/* Delete BOM Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingBom)}
        onClose={() => setDeletingBom(null)}
        onConfirm={() => deletingBom && deleteBom(deletingBom.id)}
        title="Delete Bill of Materials?"
        description={`Remove BOM version ${deletingBom?.version} for "${
          products.find((p) => p.id === deletingBom?.productId)?.name ?? 'this product'
        }"?`}
        confirmLabel="Delete BOM"
        destructive
      />
    </div>
  );
};
