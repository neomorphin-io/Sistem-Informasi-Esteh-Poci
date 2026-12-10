import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, getDefaultRouteForRole } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import MainLayout from './layouts/MainLayout';

import LoginPage from './pages/Auth/LoginPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import CashierPage from './pages/Cashier/CashierPage';
import ProductsPage from './pages/Products/ProductsPage';
import InventoryPage from './pages/Inventory/InventoryPage';
import TransactionsPage from './pages/Transactions/TransactionsPage';
import PurchasesPage from './pages/Purchases/PurchasesPage';
import CustomersPage from './pages/Customers/CustomersPage';
import EmployeesPage from './pages/Employees/EmployeesPage';
import ReportsPage from './pages/Reports/ReportsPage';
import SettingsPage from './pages/Settings/SettingsPage';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-poci-cream flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-poci-orange border-t-poci-brown rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-poci-brown">Memuat sesi PociPOS...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return children;
}

function PublicLoginRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }
  return <LoginPage />;
}

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<PublicLoginRoute />} />

            <Route
              element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cashier"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN', 'KASIR']}>
                    <CashierPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/products"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <ProductsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN', 'PENGELOLA_STOK']}>
                    <InventoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/transactions"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN', 'KASIR']}>
                    <TransactionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/purchases"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN', 'PENGELOLA_STOK']}>
                    <PurchasesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/customers"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN', 'KASIR']}>
                    <CustomersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employees"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <EmployeesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN', 'PENGELOLA_STOK']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute
                    allowedRoles={['OWNER', 'ADMIN', 'KASIR', 'PENGELOLA_STOK']}
                  >
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="/" element={<RootRedirect />} />
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
