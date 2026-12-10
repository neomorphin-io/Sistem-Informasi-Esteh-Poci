/**
 * Daftar loader halaman. Dipakai oleh React.lazy (code-splitting) sekaligus
 * oleh preloadAllPages() agar chunk halaman lain sudah ada di cache browser
 * sebelum pengguna mengkliknya.
 */
export const pageLoaders = {
  Login: () => import('./pages/Auth/LoginPage'),
  Dashboard: () => import('./pages/Dashboard/DashboardPage'),
  Cashier: () => import('./pages/Cashier/CashierPage'),
  Products: () => import('./pages/Products/ProductsPage'),
  Inventory: () => import('./pages/Inventory/InventoryPage'),
  Transactions: () => import('./pages/Transactions/TransactionsPage'),
  Purchases: () => import('./pages/Purchases/PurchasesPage'),
  Customers: () => import('./pages/Customers/CustomersPage'),
  Employees: () => import('./pages/Employees/EmployeesPage'),
  Reports: () => import('./pages/Reports/ReportsPage'),
  Settings: () => import('./pages/Settings/SettingsPage'),
};

let preloaded = false;

export function preloadAllPages() {
  if (preloaded) return;
  preloaded = true;
  const run = () => Object.values(pageLoaders).forEach((load) => load().catch(() => {}));
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 3000 });
  } else {
    setTimeout(run, 1200);
  }
}
