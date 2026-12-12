import React, { useState, useEffect, Suspense } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  CupSoda,
  Boxes,
  ReceiptText,
  Truck,
  Users,
  UserCog,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getInitials, resolveAssetUrl } from '../utils/formatters';
import api, { prefetch } from '../services/api';
import { pageLoaders, preloadAllPages } from '../pageLoaders';

// Data yang dipanaskan lebih dulu saat kursor menyentuh menu. Parameter harus
// sama persis dengan yang dipakai halamannya agar cache terpakai.
const PREFETCH_MAP = {
  '/dashboard': { chunk: 'Dashboard', calls: [['/dashboard', { params: { period: 'monthly' } }]] },
  '/cashier': {
    chunk: 'Cashier',
    calls: [
      ['/products/categories'],
      ['/products?forCashier=true'],
      ['/customers'],
      ['/settings'],
    ],
  },
  '/products': {
    chunk: 'Products',
    calls: [
      ['/products', { params: { includeArchived: 'false' } }],
      ['/products/categories'],
      ['/inventory/ingredients'],
    ],
  },
  '/inventory': {
    chunk: 'Inventory',
    calls: [
      ['/inventory/ingredients'],
      ['/inventory/movements', { params: { movementType: 'all', limit: 150 } }],
    ],
  },
  '/transactions': {
    chunk: 'Transactions',
    calls: [
      [
        '/transactions',
        { params: { cashierId: 'all', paymentMethod: 'all', status: 'all', page: 1, limit: 15 } },
      ],
      ['/users/cashiers'],
    ],
  },
  '/customers': { chunk: 'Customers', calls: [['/customers']] },
  '/purchases': {
    chunk: 'Purchases',
    calls: [
      ['/purchases', { params: { status: 'all' } }],
      ['/purchases/suppliers'],
      ['/inventory/ingredients'],
    ],
  },
  '/employees': {
    chunk: 'Employees',
    calls: [
      ['/users', { params: { role: 'all' } }],
      ['/users/roles'],
      ['/users/activity-logs', { params: { limit: 80 } }],
    ],
  },
  '/settings': { chunk: 'Settings', calls: [['/settings']] },
  '/reports': { chunk: 'Reports', calls: [] },
};

function warmRoute(path) {
  const entry = PREFETCH_MAP[path];
  if (!entry) return;
  pageLoaders[entry.chunk]?.().catch(() => {});
  entry.calls.forEach(([url, config]) => prefetch(url, config));
}

const NAV_ITEMS = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    roles: ['OWNER', 'ADMIN'],
  },
  {
    label: 'Kasir & Pesanan',
    path: '/cashier',
    icon: ShoppingBag,
    roles: ['OWNER', 'ADMIN', 'KASIR'],
  },
  {
    label: 'Produk & Kategori',
    path: '/products',
    icon: CupSoda,
    roles: ['OWNER', 'ADMIN'],
  },
  {
    label: 'Stok Bahan Baku',
    path: '/inventory',
    icon: Boxes,
    roles: ['OWNER', 'ADMIN', 'PENGELOLA_STOK'],
  },
  {
    label: 'Riwayat Transaksi',
    path: '/transactions',
    icon: ReceiptText,
    roles: ['OWNER', 'ADMIN', 'KASIR'],
  },
  {
    label: 'Pembelian & Pemasok',
    path: '/purchases',
    icon: Truck,
    roles: ['OWNER', 'ADMIN', 'PENGELOLA_STOK'],
  },
  {
    label: 'Pelanggan',
    path: '/customers',
    icon: Users,
    roles: ['OWNER', 'ADMIN', 'KASIR'],
  },
  {
    label: 'Karyawan & Pengguna',
    path: '/employees',
    icon: UserCog,
    roles: ['OWNER', 'ADMIN'],
  },
  {
    label: 'Laporan',
    path: '/reports',
    icon: BarChart3,
    roles: ['OWNER', 'ADMIN', 'PENGELOLA_STOK'],
  },
  {
    label: 'Pengaturan',
    path: '/settings',
    icon: Settings,
    roles: ['OWNER', 'ADMIN', 'KASIR', 'PENGELOLA_STOK'],
  },
];

export default function MainLayout() {
  const { user, settings, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [lowStockAlerts, setLowStockAlerts] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  // Unduh kode semua halaman saat browser sedang menganggur, sehingga klik menu
  // tidak perlu menunggu download chunk JavaScript lagi.
  useEffect(() => {
    preloadAllPages();
  }, []);

  useEffect(() => {
    if (user && ['OWNER', 'ADMIN', 'PENGELOLA_STOK'].includes(user.role)) {
      api
        .get('/inventory/ingredients?lowStockOnly=true')
        .then((res) => setLowStockAlerts(res.data.data || []))
        .catch(() => {});
    }
  }, [user, location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const activeItem =
    visibleNav.find((i) => location.pathname.startsWith(i.path)) || visibleNav[0];

  return (
    <div className="min-h-screen bg-poci-cream flex text-stone-800">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-stone-900/50 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen bg-poci-brown text-white flex flex-col transition-all duration-200 shadow-xl lg:shadow-none ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } w-64 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {settings?.logoUrl ? (
              <img
                src={resolveAssetUrl(settings.logoUrl)}
                alt="PociPOS"
                className="w-9 h-9 rounded-xl object-cover bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-poci-orange flex items-center justify-center text-white font-extrabold shadow-sm shrink-0">
                <CupSoda className="w-5 h-5" />
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="font-extrabold text-base tracking-tight leading-none truncate">
                  Poci<span className="text-poci-orange">POS</span>
                </h1>
                <p className="text-[11px] text-amber-100/70 truncate mt-0.5">
                  {settings?.businessName || 'Es Teh Poci'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="hidden lg:flex w-7 h-7 rounded-lg items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-2.5 px-3 space-y-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onMouseEnter={() => warmRoute(item.path)}
                onFocus={() => warmRoute(item.path)}
                onTouchStart={() => warmRoute(item.path)}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-semibold transition-all ${
                    isActive
                      ? 'bg-poci-orange text-white shadow-md shadow-black/15'
                      : 'text-amber-50/80 hover:bg-white/10 hover:text-white'
                  } ${collapsed ? 'lg:justify-center lg:px-0' : ''}`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed &&
                  item.path === '/inventory' &&
                  lowStockAlerts.length > 0 && (
                    <span className="ml-auto px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-poci-red text-white">
                      {lowStockAlerts.length}
                    </span>
                  )}
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-white/10 shrink-0">
          {!collapsed && (
            <div className="px-3 py-2.5 mb-2 rounded-xl bg-black/15 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-poci-orange/90 text-white font-bold text-xs flex items-center justify-center shrink-0">
                {getInitials(user?.fullName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">{user?.fullName}</p>
                <p className="text-[10px] text-amber-200/80 truncate">{user?.roleDisplayName}</p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Keluar dari PociPOS"
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-200 hover:bg-poci-red hover:text-white transition ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Keluar (Logout)</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-stone-200/70 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-poci-brown hover:bg-poci-cream transition"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-stone-800 truncate">
                {activeItem?.label || 'PociPOS'}
              </h2>
              <p className="text-[11px] text-stone-400 hidden sm:block truncate">
                {settings?.outletName || 'Outlet Utama Es Teh Poci'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Low Stock Notification Bell */}
            {['OWNER', 'ADMIN', 'PENGELOLA_STOK'].includes(user?.role) && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative w-10 h-10 rounded-full bg-poci-cream hover:bg-poci-cream-dark flex items-center justify-center text-poci-brown transition"
                >
                  <Bell className="w-4 h-4" />
                  {lowStockAlerts.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-poci-red ring-2 ring-white" />
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-elevated border border-stone-100 p-4 z-50">
                    <div className="flex items-center justify-between pb-2.5 border-b border-stone-100">
                      <span className="text-xs font-bold text-stone-800">
                        Peringatan Stok Minimum
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-poci-red-soft text-poci-red">
                        {lowStockAlerts.length} item
                      </span>
                    </div>
                    {lowStockAlerts.length === 0 ? (
                      <p className="text-xs text-stone-500 py-4 text-center">
                        Seluruh stok bahan baku dalam batas aman.
                      </p>
                    ) : (
                      <div className="divide-y divide-stone-100 max-h-60 overflow-y-auto my-1">
                        {lowStockAlerts.map((ing) => (
                          <div key={ing.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <AlertTriangle className="w-4 h-4 text-poci-red shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-stone-800 truncate">
                                  {ing.name}
                                </p>
                                <p className="text-[11px] text-stone-400">
                                  Min: {ing.minimumStock} {ing.unit}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-poci-red shrink-0">
                              {ing.currentStock} {ing.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/inventory');
                      }}
                      className="mt-2 w-full py-2 rounded-xl bg-poci-cream hover:bg-poci-cream-dark text-poci-brown text-xs font-bold transition"
                    >
                      Kelola Persediaan →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Profile Badge */}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full bg-poci-cream/80 hover:bg-poci-cream-dark border border-stone-200/60 transition"
            >
              <div className="w-8 h-8 rounded-full bg-poci-brown text-white text-xs font-bold flex items-center justify-center">
                {getInitials(user?.fullName)}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-stone-800 leading-tight">{user?.fullName}</p>
                <p className="text-[10px] font-semibold text-poci-orange-dark leading-tight">
                  {user?.roleDisplayName}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full min-w-0 mx-auto">
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-24">
                <div className="w-8 h-8 border-4 border-poci-orange border-t-poci-brown rounded-full animate-spin" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
