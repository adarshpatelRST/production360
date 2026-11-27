/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AppStateProvider } from './context/AppStateContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { CompanyPlantPage } from './pages/modules/CompanyPlantPage';
import { FinishedGoodsPage } from './pages/modules/FinishedGoodsPage';
import { InventoryPage } from './pages/modules/InventoryPage';
import { ProductionEntryPage } from './pages/modules/ProductionEntryPage';
import { ProductionPlanningPage } from './pages/modules/ProductionPlanningPage';
import { ProductsPage } from './pages/modules/ProductsPage';
import { QualityPage } from './pages/modules/QualityPage';
import { ReportsPage } from './pages/modules/ReportsPage';
import { RequestsPage } from './pages/modules/RequestsPage';
import { ShiftsPage } from './pages/modules/ShiftsPage';
import { SuppliersPage } from './pages/modules/SuppliersPage';
import { UsersPage } from './pages/modules/UsersPage';
import { WorkOrdersPage } from './pages/modules/WorkOrdersPage';

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<AppLayout />}>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute moduleId="dashboard">
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/companies-plants"
              element={
                <ProtectedRoute moduleId="company-plants">
                  <CompanyPlantPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedRoute moduleId="users">
                  <UsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/products"
              element={
                <ProtectedRoute moduleId="products">
                  <ProductsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/suppliers"
              element={
                <ProtectedRoute moduleId="suppliers">
                  <SuppliersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory"
              element={
                <ProtectedRoute moduleId="inventory">
                  <InventoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/production-planning"
              element={
                <ProtectedRoute moduleId="production-planning">
                  <ProductionPlanningPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/work-orders"
              element={
                <ProtectedRoute moduleId="work-orders">
                  <WorkOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/shifts"
              element={
                <ProtectedRoute moduleId="shifts">
                  <ShiftsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/production-entries"
              element={
                <ProtectedRoute moduleId="production-entries">
                  <ProductionEntryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quality"
              element={
                <ProtectedRoute moduleId="quality">
                  <QualityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/requests"
              element={
                <ProtectedRoute moduleId="requests">
                  <RequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/finished-goods"
              element={
                <ProtectedRoute moduleId="finished-goods">
                  <FinishedGoodsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute moduleId="reports">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AppStateProvider>
  );
}
