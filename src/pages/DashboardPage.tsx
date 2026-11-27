import React, { useState } from 'react';
import { Calendar, Factory } from 'lucide-react';
import { ROLE_META } from '../config/roles';
import { useAppState } from '../context/AppStateContext';
import { UserRole } from '../types';
import { PageHeader } from '../components/ui/PageHeader';
import {
  DATE_RANGE_OPTIONS,
  DateRangeKey,
} from '../components/dashboard/dashboardUtils';
import { OperatorDashboard } from '../components/dashboard/OperatorDashboard';
import { ProductionManagerDashboard } from '../components/dashboard/ProductionManagerDashboard';
import { QualityManagerDashboard } from '../components/dashboard/QualityManagerDashboard';
import { StoreProcurementDashboard } from '../components/dashboard/StoreProcurementDashboard';
import { SuperAdminDashboard } from '../components/dashboard/SuperAdminDashboard';
import { SupervisorDashboard } from '../components/dashboard/SupervisorDashboard';

export const DashboardPage: React.FC = () => {
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    setSelectedPlantId,
    scopedPlants,
  } = useAppState();

  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');

  if (!currentUser) return null;

  const roleMeta = ROLE_META[currentUser.role];
  const activeCompany = data.companies.find((c) => c.id === selectedCompanyId);

  const canFilterPlant =
    currentUser.role === UserRole.SUPER_ADMIN ||
    currentUser.role === UserRole.PRODUCTION_MANAGER ||
    currentUser.role === UserRole.STORE_PROCUREMENT_MANAGER ||
    currentUser.role === UserRole.QUALITY_MANAGER;

  const plantOptions =
    currentUser.role === UserRole.SUPER_ADMIN ? data.plants : scopedPlants;

  return (
    <div className="space-y-6">
      <PageHeader
        metaText={`${roleMeta.defaultLandingNote} · ${activeCompany?.name ?? 'Production360'}`}
        title={`${roleMeta.shortTitle} Dashboard`}
        description={roleMeta.responsibility}
      />

      {/* Dashboard Filter Bar: Date Filter + Plant Filter (where applicable) */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 mr-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Date Range:</span>
          </span>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {DATE_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setDateRange(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  dateRange === opt.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Factory className="w-3.5 h-3.5" />
            <span>Plant Scope:</span>
          </span>
          {canFilterPlant ? (
            <select
              value={selectedPlantId}
              onChange={(e) => setSelectedPlantId(e.target.value)}
              aria-label="Filter dashboard by plant"
              className="h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">
                All Plants ({plantOptions.length})
              </option>
              {plantOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-medium text-slate-700 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              {data.plants.find((p) => p.id === currentUser.plantId)?.name ??
                'Assigned Plant'}
            </span>
          )}
        </div>
      </div>

      {/* Role-Specific Dashboard Content */}
      {currentUser.role === UserRole.SUPER_ADMIN && (
        <SuperAdminDashboard
          dateRange={dateRange}
          selectedPlantId={selectedPlantId}
        />
      )}

      {currentUser.role === UserRole.PRODUCTION_MANAGER && (
        <ProductionManagerDashboard
          dateRange={dateRange}
          selectedCompanyId={selectedCompanyId}
          selectedPlantId={selectedPlantId}
        />
      )}

      {currentUser.role === UserRole.SUPERVISOR && (
        <SupervisorDashboard
          dateRange={dateRange}
          selectedCompanyId={selectedCompanyId}
          selectedPlantId={selectedPlantId}
        />
      )}

      {currentUser.role === UserRole.OPERATOR && (
        <OperatorDashboard dateRange={dateRange} />
      )}

      {currentUser.role === UserRole.STORE_PROCUREMENT_MANAGER && (
        <StoreProcurementDashboard
          dateRange={dateRange}
          selectedCompanyId={selectedCompanyId}
          selectedPlantId={selectedPlantId}
        />
      )}

      {currentUser.role === UserRole.QUALITY_MANAGER && (
        <QualityManagerDashboard
          dateRange={dateRange}
          selectedCompanyId={selectedCompanyId}
          selectedPlantId={selectedPlantId}
        />
      )}
    </div>
  );
};
