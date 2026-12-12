import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  TrendingUp,
  CupSoda,
  DollarSign,
  Boxes,
  Search,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import {
  formatRupiah,
  formatDate,
  formatNumber,
  todayISO,
  daysAgoISO,
} from '../../utils/formatters';
import { exportReportToExcel, exportReportToPDF } from '../../utils/exportUtils';
import {
  StatusBadge,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export default function ReportsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const isOwner = user?.role === 'OWNER';
  const isStockOnly = user?.role === 'PENGELOLA_STOK';
  const [activeTab, setActiveTab] = useState(isStockOnly ? 'inventory' : 'sales');
  const [startDate, setStartDate] = useState(daysAgoISO(29));
  const [endDate, setEndDate] = useState(todayISO());
  const [searchQuery, setSearchQuery] = useState('');

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports', {
        params: { startDate, endDate },
      });
      setReportData(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleExportExcel = async () => {
    if (!reportData) return;
    try {
      await exportReportToExcel(reportData, activeTab, { startDate, endDate });
      showToast('Laporan Excel (.xlsx) berhasil diunduh.');
    } catch {
      showToast('Gagal membuat file Excel.', 'error');
    }
  };

  const handleExportPdf = async () => {
    if (!reportData) return;
    try {
      await exportReportToPDF(reportData, activeTab, { startDate, endDate });
      showToast('Laporan PDF (.pdf) berhasil diunduh.');
    } catch {
      showToast('Gagal membuat file PDF.', 'error');
    }
  };

  if (loading && !reportData) return <LoadingSkeleton rows={8} />;
  if (error) return <ErrorState message={error} onRetry={fetchReports} />;

  const summary = reportData?.summary || {};
  const reportCards = [
    {
      id: 'sales',
      title: 'Penjualan',
      desc: 'Total penjualan harian, jumlah transaksi, metode pembayaran & kasir',
      icon: TrendingUp,
      tone: 'bg-emerald-50 text-poci-green',
      hidden: isStockOnly,
    },
    {
      id: 'products',
      title: 'Produk',
      desc: 'Produk paling banyak terjual, kuantitas cup, pendapatan per produk',
      icon: CupSoda,
      tone: 'bg-amber-50 text-poci-orange-dark',
      hidden: isStockOnly,
    },
    {
      id: 'financial',
      title: 'Laba Rugi / Keuangan',
      desc: 'Total pendapatan, estimasi HPP, estimasi laba kotor & margin',
      icon: DollarSign,
      tone: 'bg-sky-50 text-sky-700',
      hidden: !isOwner,
    },
    {
      id: 'inventory',
      title: 'Persediaan',
      desc: 'Stok bahan baku saat ini, bahan hampir habis, riwayat stok masuk/keluar',
      icon: Boxes,
      tone: 'bg-poci-cream text-poci-brown',
      hidden: false,
    },
  ].filter((c) => !c.hidden);

  return (
    <div className="space-y-5">
      {/* Header + Date Filter + Export Buttons matching PDF Page 7 Top */}
      <div className="bg-white rounded-3xl p-6 shadow-card border border-stone-100 space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-stone-900">Laporan</h3>
            <p className="text-xs text-stone-500">
              {isStockOnly
                ? 'Pemantauan stok bahan baku, batas minimum, dan nilai persediaan'
                : isOwner
                ? 'Analisis data penjualan, produk, estimasi laba kotor, dan inventori bahan baku'
                : 'Analisis data penjualan, performa produk, dan inventori bahan baku'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50/70">
              <Calendar className="w-3.5 h-3.5 text-poci-brown" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent font-semibold text-stone-700 focus:outline-none"
              />
              <span className="text-stone-400">-</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent font-semibold text-stone-700 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={fetchReports}
              className="px-4 py-2 rounded-xl border border-stone-200 hover:bg-poci-cream font-extrabold text-stone-800 transition"
            >
              Tampilkan
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 hover:bg-poci-brown text-white font-extrabold shadow-sm transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-800 font-extrabold transition"
            >
              <FileText className="w-3.5 h-3.5 text-poci-red" />
              PDF
            </button>
          </div>
        </div>

        {/* Selectable Report Cards matching role permissions */}
        <div
          className={`grid grid-cols-1 gap-4 ${
            reportCards.length === 1
              ? ''
              : reportCards.length === 2
              ? 'sm:grid-cols-2'
              : reportCards.length === 3
              ? 'sm:grid-cols-3'
              : 'sm:grid-cols-2 xl:grid-cols-4'
          }`}
        >
          {reportCards.map((card) => {
            const Icon = card.icon;
            const active = activeTab === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveTab(card.id)}
                className={`text-left p-4 rounded-2xl border transition-all ${
                  active
                    ? 'border-poci-orange bg-poci-orange-soft/35 ring-2 ring-poci-orange/25 shadow-sm'
                    : 'border-stone-200/80 bg-white hover:bg-stone-50/70'
                }`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.tone}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-extrabold text-sm text-stone-900">{card.title}</span>
                </div>
                <p className="text-[11px] text-stone-500 leading-relaxed">{card.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Big Metric Cards (HPP & Laba Kotor khusus Owner) */}
        {!isStockOnly && (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${
              isOwner ? 'xl:grid-cols-4' : 'xl:grid-cols-2'
            }`}
          >
            <div className="p-4 rounded-2xl border border-stone-100 bg-stone-50/50">
              <div className="flex items-center justify-between text-xs text-stone-500 font-semibold">
                <span>Total Transaksi</span>
                <FileSpreadsheet className="w-3.5 h-3.5 text-stone-400" />
              </div>
              <p className="text-2xl font-extrabold text-stone-900 mt-2">
                {summary.totalTransactions || 0}
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-stone-100 bg-stone-50/50">
              <div className="flex items-center justify-between text-xs text-stone-500 font-semibold">
                <span>Total Pendapatan</span>
                <TrendingUp className="w-3.5 h-3.5 text-poci-green" />
              </div>
              <p className="text-2xl font-extrabold text-stone-900 mt-2">
                {formatRupiah(summary.totalRevenue || 0)}
              </p>
            </div>

            {isOwner && (
              <>
                <div className="p-4 rounded-2xl border border-stone-100 bg-stone-50/50">
                  <div className="flex items-center justify-between text-xs text-stone-500 font-semibold">
                    <span>Estimasi HPP</span>
                    <DollarSign className="w-3.5 h-3.5 text-poci-orange" />
                  </div>
                  <p className="text-2xl font-extrabold text-stone-900 mt-2">
                    {formatRupiah(summary.estimatedCogs || 0)}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-stone-100 bg-stone-50/50">
                  <div className="flex items-center justify-between text-xs text-stone-500 font-semibold">
                    <span>Estimasi Laba Kotor ({summary.profitMargin || 0}%)</span>
                    <TrendingUp className="w-3.5 h-3.5 text-poci-brown" />
                  </div>
                  <p className="text-2xl font-extrabold text-poci-green mt-2">
                    {formatRupiah(summary.estimatedGrossProfit || 0)}
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        {/* Search inside Report Table */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <h4 className="font-extrabold text-sm text-stone-800">
            {activeTab === 'sales' && 'Rincian Penjualan Harian & Metode Pembayaran'}
            {activeTab === 'products' && 'Peringkat Penjualan & Pendapatan per Produk'}
            {activeTab === 'financial' && 'Rincian Pendapatan, Estimasi HPP & Laba Kotor'}
            {activeTab === 'inventory' && 'Status Stok Bahan Baku & Mutasi Periode'}
          </h4>
          <div className="relative w-60">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari data di tabel..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-poci-orange"
            />
          </div>
        </div>

        {/* Active Report Detail Tables */}
        {activeTab === 'sales' && (
          <div className="space-y-6">
            {/* Payment Method Breakdown Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(reportData?.salesReport?.byPaymentMethod || []).map((pm) => (
                <div
                  key={pm.method}
                  className="p-4 rounded-2xl bg-poci-cream/40 border border-stone-200/60 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-stone-600">Metode {pm.label}</p>
                    <p className="text-[11px] text-stone-400">{pm.count} transaksi berhasil</p>
                  </div>
                  <span className="text-base font-extrabold text-poci-brown">
                    {formatRupiah(pm.revenue)}
                  </span>
                </div>
              ))}
            </div>

            {(reportData?.salesReport?.dailyBreakdown || []).length === 0 ? (
              <EmptyState title="Belum ada transaksi penjualan pada periode ini" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                      <th className="py-3 pr-3">Tanggal</th>
                      <th className="py-3 px-3">Jumlah Transaksi</th>
                      <th className="py-3 px-3">Produk Terjual</th>
                      <th className="py-3 pl-3 text-right">Pendapatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(reportData?.salesReport?.dailyBreakdown || [])
                      .filter((r) =>
                        searchQuery ? r.date.includes(searchQuery) : true
                      )
                      .map((row) => (
                        <tr key={row.date} className="hover:bg-poci-cream/35">
                          <td className="py-3.5 pr-3 font-bold text-stone-800">
                            {formatDate(row.date)}
                          </td>
                          <td className="py-3.5 px-3 text-stone-700">{row.transactionCount}</td>
                          <td className="py-3.5 px-3 text-stone-600">{row.itemsSold} Cup</td>
                          <td className="py-3.5 pl-3 text-right font-extrabold text-stone-900">
                            {formatRupiah(row.revenue)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'products' && (
          <div className="overflow-x-auto">
            {(reportData?.productReport || []).length === 0 ? (
              <EmptyState title="Belum ada produk terjual pada periode ini" />
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3 pr-3">Peringkat</th>
                    <th className="py-3 px-3">Nama Produk</th>
                    <th className="py-3 px-3">Kategori</th>
                    <th className="py-3 px-3">Jumlah Terjual</th>
                    <th className="py-3 px-3">Pendapatan</th>
                    <th className="py-3 pl-3 text-right">Estimasi Laba</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(reportData?.productReport || [])
                    .filter((p) =>
                      searchQuery
                        ? p.productName.toLowerCase().includes(searchQuery.toLowerCase())
                        : true
                    )
                    .map((p, idx) => (
                      <tr key={p.productId} className="hover:bg-poci-cream/35">
                        <td className="py-3.5 pr-3 font-extrabold text-poci-orange-dark">
                          #{idx + 1}
                        </td>
                        <td className="py-3.5 px-3 font-bold text-stone-800">{p.productName}</td>
                        <td className="py-3.5 px-3 text-stone-500">{p.categoryName}</td>
                        <td className="py-3.5 px-3 font-extrabold text-stone-800">
                          {p.quantitySold} Cup
                        </td>
                        <td className="py-3.5 px-3 font-bold text-stone-800">
                          {formatRupiah(p.revenue)}
                        </td>
                        <td className="py-3.5 pl-3 text-right font-extrabold text-poci-green">
                          {formatRupiah(p.estimatedProfit)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'financial' && (
          <div className="overflow-x-auto">
            {(reportData?.financialReport?.dailyFinancials || []).length === 0 ? (
              <EmptyState title="Belum ada data keuangan pada periode ini" />
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3 pr-3">Tanggal</th>
                    <th className="py-3 px-3">Total Pendapatan</th>
                    <th className="py-3 px-3">Estimasi HPP</th>
                    <th className="py-3 pl-3 text-right">Estimasi Laba Kotor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(reportData?.financialReport?.dailyFinancials || []).map((f) => (
                    <tr key={f.date} className="hover:bg-poci-cream/35">
                      <td className="py-3.5 pr-3 font-bold text-stone-800">
                        {formatDate(f.date)}
                      </td>
                      <td className="py-3.5 px-3 font-bold text-stone-800">
                        {formatRupiah(f.revenue)}
                      </td>
                      <td className="py-3.5 px-3 text-stone-600">{formatRupiah(f.cogs)}</td>
                      <td className="py-3.5 pl-3 text-right font-extrabold text-poci-green">
                        {formatRupiah(f.grossProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3 pr-3">Kode</th>
                    <th className="py-3 px-3">Bahan Baku</th>
                    <th className="py-3 px-3">Stok Saat Ini</th>
                    <th className="py-3 px-3">Batas Minimum</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Nilai Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(reportData?.inventoryReport?.allStock || [])
                    .filter((i) =>
                      searchQuery
                        ? i.name.toLowerCase().includes(searchQuery.toLowerCase())
                        : true
                    )
                    .map((i) => (
                      <tr key={i.id} className="hover:bg-poci-cream/35">
                        <td className="py-3 pr-3 text-stone-400 font-semibold">{i.code}</td>
                        <td className="py-3 px-3 font-bold text-stone-800">{i.name}</td>
                        <td className="py-3 px-3 font-extrabold text-stone-800">
                          {formatNumber(i.currentStock)} {i.unit}
                        </td>
                        <td className="py-3 px-3 text-stone-500">
                          {formatNumber(i.minimumStock)} {i.unit}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge
                            variant={
                              i.status === 'Aman'
                                ? 'success'
                                : i.status === 'Hampir Habis'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {i.status}
                          </StatusBadge>
                        </td>
                        <td className="py-3 pl-3 text-right font-bold text-stone-800">
                          {formatRupiah(i.stockValue)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
