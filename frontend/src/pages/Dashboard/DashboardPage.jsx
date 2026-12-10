import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  CupSoda,
  Wallet,
  TrendingUp,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
  Search,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api, { extractErrorMessage } from '../../services/api';
import { formatRupiah, formatDate } from '../../utils/formatters';
import {
  StatCard,
  StatusBadge,
  LoadingSkeleton,
  ErrorState,
  EmptyState,
} from '../../components/ui';
import ReceiptModal from '../../components/ReceiptModal';
import { useAuth } from '../../hooks/useAuth';

const DONUT_COLORS = ['#D98B48', '#693D2A', '#39845C', '#E7B17A', '#A86F4E'];

export default function DashboardPage() {
  const navigate = useNavigate();
  const { settings } = useAuth();

  const [period, setPeriod] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchTx, setSearchTx] = useState('');
  const [rightTab, setRightTab] = useState('topProducts'); // topProducts | lowStock

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      } else {
        params.period = period;
      }
      const res = await api.get('/dashboard', { params });
      setData(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-24 bg-white rounded-2xl animate-pulse" />
          ))}
        </div>
        <LoadingSkeleton rows={7} />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchDashboard} />;
  }

  const kpi = data?.kpi || {};
  const salesTrend = data?.salesTrend || [];
  const categoryBreakdown = data?.categoryBreakdown || [];
  const topProducts = data?.topProducts || [];
  const lowStock = data?.lowStockIngredients || [];
  const recentOrders = (data?.recentTransactions || []).filter((tx) =>
    searchTx.trim()
      ? tx.transactionNumber.toLowerCase().includes(searchTx.toLowerCase()) ||
        (tx.cashier?.fullName || '').toLowerCase().includes(searchTx.toLowerCase())
      : true
  );

  const topCategoryPct = categoryBreakdown[0]?.percentage || 0;

  return (
    <div className="space-y-6">
      {/* Top Period & Date Filter Bar matching PDF Page 2 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white rounded-2xl px-5 py-3.5 shadow-card border border-stone-100">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'daily', label: 'Hari Ini' },
            { id: 'weekly', label: '7 Hari' },
            { id: 'monthly', label: '30 Hari' },
            { id: 'yearly', label: 'Tahun Ini' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setPeriod(p.id);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                !startDate && period === p.id
                  ? 'bg-poci-orange text-white shadow-sm'
                  : 'bg-poci-cream text-stone-600 hover:bg-poci-cream-dark'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 bg-poci-cream/70 px-3 py-1.5 rounded-xl border border-stone-200/70">
            <Calendar className="w-3.5 h-3.5 text-poci-brown" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent text-stone-700 font-medium focus:outline-none"
            />
            <span className="text-stone-400">→</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent text-stone-700 font-medium focus:outline-none"
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-bold text-poci-red hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Stat Cards matching PDF Page 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Jumlah Transaksi"
          value={kpi.totalTransactions || 0}
          subtitle="Transaksi penjualan berhasil"
          icon={ShoppingBag}
          tone="orange"
        />
        <StatCard
          title="Produk Terjual"
          value={`${kpi.totalProductsSold || 0} Cup`}
          subtitle={`Rata-rata ${formatRupiah(kpi.averageTransaction || 0)}/trx`}
          icon={CupSoda}
          tone="green"
        />
        <StatCard
          title="Total Penjualan"
          value={formatRupiah(kpi.totalSales || 0)}
          subtitle="Pendapatan kotor periode terpilih"
          icon={Wallet}
          tone="pink"
        />
        <StatCard
          title="Estimasi Laba Kotor"
          value={formatRupiah(kpi.estimatedGrossProfit || 0)}
          subtitle={`HPP: ${formatRupiah(kpi.estimatedCogs || 0)}`}
          icon={TrendingUp}
          tone="brown"
        />
      </div>

      {/* Middle Row: Spline Revenue Chart + Category Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Total Revenue Area/Spline Chart */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-6 shadow-card border border-stone-100">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-extrabold text-stone-800">Grafik Penjualan</h3>
              <p className="text-xs text-stone-400">
                Perbandingan pendapatan penjualan dengan estimasi HPP
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-stone-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-poci-orange" />
                Pendapatan
              </span>
              <span className="inline-flex items-center gap-1.5 text-stone-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-poci-brown" />
                Estimasi HPP
              </span>
            </div>
          </div>

          {salesTrend.length === 0 ? (
            <EmptyState
              title="Belum ada data grafik"
              description="Data grafik penjualan akan muncul setelah ada transaksi pada periode ini."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D98B48" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#D98B48" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1ECE6" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#8A7E75' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#8A7E75' }}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#29201B',
                      border: 'none',
                      borderRadius: '14px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                    formatter={(val, name) => [
                      formatRupiah(val),
                      name === 'revenue' ? 'Pendapatan' : 'Estimasi HPP',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#D98B48"
                    strokeWidth={2.8}
                    fillOpacity={1}
                    fill="url(#revGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cogs"
                    stroke="#693D2A"
                    strokeWidth={2.2}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Category Revenue Donut Chart matching PDF Page 2 */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-card border border-stone-100 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-stone-800">Proporsi Kategori</h3>
              <p className="text-xs text-stone-400">Kontribusi pendapatan per kategori</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="text-xs font-bold text-poci-orange-dark hover:underline inline-flex items-center gap-0.5"
            >
              Detail <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <EmptyState
              title="Belum ada penjualan"
              description="Proporsi kategori tampil setelah transaksi tercatat."
            />
          ) : (
            <>
              <div className="relative h-52 w-full my-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="revenue"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          stroke="none"
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatRupiah(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-extrabold text-stone-800">{topCategoryPct}%</span>
                  <span className="text-[10px] font-semibold text-stone-400 max-w-[95px] truncate">
                    {categoryBreakdown[0]?.name}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2 border-t border-stone-100">
                {categoryBreakdown.slice(0, 4).map((cat, idx) => (
                  <div key={cat.name} className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    />
                    <span className="truncate max-w-[100px]">{cat.name}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Orders Table + Top Products / Low Stock Progress Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Recent Transactions */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-6 shadow-card border border-stone-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-extrabold text-stone-800">Riwayat Transaksi Terbaru</h3>
              <p className="text-xs text-stone-400">Klik baris transaksi untuk melihat detail struk</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTx}
                  onChange={(e) => setSearchTx(e.target.value)}
                  placeholder="Cari transaksi..."
                  className="pl-8 pr-3 py-1.5 rounded-full bg-poci-cream/70 border border-stone-200/70 text-xs focus:outline-none focus:border-poci-orange"
                />
              </div>
              <button
                type="button"
                onClick={() => navigate('/transactions')}
                className="px-3 py-1.5 rounded-full bg-poci-cream hover:bg-poci-cream-dark text-poci-brown text-xs font-bold transition"
              >
                Semua →
              </button>
            </div>
          </div>

          {recentOrders.length === 0 ? (
            <EmptyState
              title="Belum ada transaksi terbaru"
              description="Transaksi penjualan dari halaman Kasir akan tampil di sini."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3 pr-3">No. Transaksi</th>
                    <th className="py-3 px-3">Metode</th>
                    <th className="py-3 px-3">Kasir</th>
                    <th className="py-3 px-3">Waktu</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {recentOrders.map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => setSelectedTx(tx)}
                      className="hover:bg-poci-cream/40 cursor-pointer transition"
                    >
                      <td className="py-3.5 pr-3 font-bold text-stone-800">
                        {tx.transactionNumber}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-stone-600">
                        {tx.paymentMethod === 'CASH' ? 'Tunai' : 'QRIS'}
                      </td>
                      <td className="py-3.5 px-3 text-stone-600">{tx.cashier?.fullName || '-'}</td>
                      <td className="py-3.5 px-3 text-stone-500">
                        {formatDate(tx.createdAt, true)}
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusBadge
                          variant={tx.status === 'COMPLETED' ? 'success' : 'danger'}
                        >
                          {tx.status === 'COMPLETED' ? 'Paid' : 'Batal'}
                        </StatusBadge>
                      </td>
                      <td className="py-3.5 pl-3 text-right font-extrabold text-stone-800">
                        {formatRupiah(tx.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Produk Terlaris & Peringatan Stok Minimum matching PDF Page 2 Progress Card */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-card border border-stone-100 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex bg-poci-cream p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setRightTab('topProducts')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  rightTab === 'topProducts'
                    ? 'bg-white text-poci-brown shadow-sm'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Produk Terlaris
              </button>
              <button
                type="button"
                onClick={() => setRightTab('lowStock')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                  rightTab === 'lowStock'
                    ? 'bg-white text-poci-red shadow-sm'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Stok Kritis
                {lowStock.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-poci-red text-white text-[10px]">
                    {lowStock.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {rightTab === 'topProducts' ? (
            topProducts.length === 0 ? (
              <EmptyState
                title="Belum ada produk terjual"
                description="Produk terlaris akan diurutkan otomatis."
              />
            ) : (
              <div className="space-y-4">
                {topProducts.map((prod) => (
                  <div
                    key={prod.productId}
                    onClick={() => navigate('/products')}
                    className="flex items-center gap-3 cursor-pointer group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-poci-orange-soft text-poci-orange-dark flex items-center justify-center shrink-0 overflow-hidden border border-poci-orange/20">
                      {prod.imageUrl ? (
                        <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
                      ) : (
                        <CupSoda className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-bold text-stone-800 truncate group-hover:text-poci-orange-dark transition">
                          {prod.name}{' '}
                          <span className="text-stone-400 font-medium">{prod.percentage}%</span>
                        </span>
                        <span className="font-extrabold text-stone-800 shrink-0 ml-2">
                          {prod.quantitySold}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-poci-orange rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(8, prod.percentage)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : lowStock.length === 0 ? (
            <EmptyState
              title="Stok bahan baku aman"
              description="Tidak ada bahan baku yang berada di bawah batas minimum."
            />
          ) : (
            <div className="space-y-3.5">
              {lowStock.map((ing) => {
                const pct =
                  ing.minimumStock > 0
                    ? Math.min(100, Math.round((ing.currentStock / ing.minimumStock) * 100))
                    : 0;
                return (
                  <div
                    key={ing.id}
                    onClick={() => navigate('/inventory')}
                    className="p-3 rounded-2xl bg-poci-red-soft/50 border border-poci-red/15 cursor-pointer hover:bg-poci-red-soft transition"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-stone-800 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-poci-red shrink-0" />
                        {ing.name}
                      </span>
                      <span className="font-extrabold text-poci-red">
                        {ing.currentStock} / {ing.minimumStock} {ing.unit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-white rounded-full overflow-hidden">
                      <div
                        className="h-full bg-poci-red rounded-full"
                        style={{ width: `${Math.max(6, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => navigate('/purchases')}
                className="w-full mt-2 py-2.5 rounded-xl bg-poci-brown text-white text-xs font-bold hover:bg-poci-brown-dark transition"
              >
                Buat Pembelian Restock →
              </button>
            </div>
          )}
        </div>
      </div>

      <ReceiptModal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
        settings={settings}
      />
    </div>
  );
}
