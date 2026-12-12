import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Calendar,
  Printer,
  Eye,
  Ban,
  ReceiptText,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { formatRupiah, formatDate } from '../../utils/formatters';
import {
  StatusBadge,
  Modal,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
  Pagination,
} from '../../components/ui';
import ReceiptModal from '../../components/ReceiptModal';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export default function TransactionsPage() {
  const { user, settings } = useAuth();
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState([]);
  const [cashiers, setCashiers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters (PRD 3.7)
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [cashierId, setCashierId] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  // View / Reprint Receipt
  const [selectedTx, setSelectedTx] = useState(null);

  // Cancel / Void Transaction Modal (Owner / Admin)
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [restoreStock, setRestoreStock] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  const canCancel = ['OWNER', 'ADMIN'].includes(user?.role);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [txRes, cashRes] = await Promise.all([
        api.get('/transactions', {
          params: {
            search,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            cashierId,
            paymentMethod,
            status,
            page,
            limit: 15,
          },
        }),
        api.get('/users/cashiers'),
      ]);
      setTransactions(txRes.data.data || []);
      setMeta(txRes.data.meta || { page: 1, totalPages: 1, total: 0 });
      setCashiers(cashRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, startDate, endDate, cashierId, paymentMethod, status, page]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    if (cancelReason.trim().length < 3) {
      showToast('Alasan pembatalan wajib diisi minimal 3 karakter.', 'error');
      return;
    }
    setCancelling(true);
    try {
      await api.post(`/transactions/${cancelTarget.id}/cancel`, {
        cancelReason: cancelReason.trim(),
        restoreStock,
      });
      showToast(`Transaksi ${cancelTarget.transactionNumber} berhasil dibatalkan.`);
      setCancelTarget(null);
      setCancelReason('');
      loadTransactions();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (loading && transactions.length === 0) return <LoadingSkeleton rows={8} />;
  if (error) return <ErrorState message={error} onRetry={loadTransactions} />;

  return (
    <div className="space-y-5">
      {/* Main Rounded White Card matching PDF Page 5 Top (Order History) */}
      <div className="bg-white rounded-3xl p-6 shadow-card border border-stone-100 space-y-5 min-w-0">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 border-b border-stone-100">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari Nomor Transaksi (#TRX-...) atau Pelanggan..."
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-poci-cream/60 border border-stone-200/80 text-xs font-medium focus:outline-none focus:bg-white focus:border-poci-orange transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 bg-poci-cream/60 px-3 py-2 rounded-xl border border-stone-200/70">
              <Calendar className="w-3.5 h-3.5 text-poci-brown" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent font-semibold text-stone-700 focus:outline-none"
              />
              <span className="text-stone-400">-</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent font-semibold text-stone-700 focus:outline-none"
              />
            </div>

            <select
              value={cashierId}
              onChange={(e) => {
                setCashierId(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold text-stone-700"
            >
              <option value="all">Semua Kasir</option>
              {cashiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>

            <select
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold text-stone-700"
            >
              <option value="all">Semua Pembayaran</option>
              <option value="CASH">Tunai (Cash)</option>
              <option value="QRIS">QRIS</option>
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold text-stone-700"
            >
              <option value="all">Semua Status</option>
              <option value="COMPLETED">Berhasil</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
          </div>
        </div>

        {/* Transactions Table matching PDF Page 5 Top */}
        {transactions.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="Belum ada riwayat transaksi"
            description="Transaksi yang diselesaikan pada halaman Kasir akan tampil di sini."
          />
        ) : (
          <>
            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3.5 pr-3">Order ID / No. Transaksi</th>
                    <th className="py-3.5 px-3">Tanggal & Waktu</th>
                    <th className="py-3.5 px-3">Kasir</th>
                    <th className="py-3.5 px-3">Daftar Produk</th>
                    <th className="py-3.5 px-3">Total</th>
                    <th className="py-3.5 px-3">Metode</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {transactions.map((tx) => {
                    const totalQty = (tx.details || []).reduce((s, d) => s + d.quantity, 0);
                    const summaryNames = (tx.details || [])
                      .map((d) => `${d.productNameSnapshot} (${d.quantity})`)
                      .join(', ');

                    return (
                      <tr key={tx.id} className="hover:bg-poci-cream/35 transition">
                        <td className="py-3.5 pr-3">
                          <span className="font-extrabold text-stone-800">
                            #{tx.transactionNumber}
                          </span>
                          {tx.customer && (
                            <p className="text-[11px] text-stone-400">{tx.customer.name}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-stone-600">
                          {formatDate(tx.createdAt, true)}
                        </td>
                        <td className="py-3.5 px-3 font-medium text-stone-700">
                          {tx.cashier?.fullName || '-'}
                        </td>
                        <td className="py-3.5 px-3 max-w-xs">
                          <p className="text-stone-700 font-medium truncate" title={summaryNames}>
                            {summaryNames || '-'}
                          </p>
                          <p className="text-[11px] text-stone-400">{totalQty} item</p>
                        </td>
                        <td className="py-3.5 px-3 font-extrabold text-stone-900">
                          {formatRupiah(tx.totalAmount)}
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusBadge
                            variant={tx.paymentMethod === 'CASH' ? 'success' : 'info'}
                          >
                            {tx.paymentMethod === 'CASH' ? 'Cash / Tunai' : 'QRIS'}
                          </StatusBadge>
                        </td>
                        <td className="py-3.5 px-3">
                          {tx.status === 'COMPLETED' ? (
                            <StatusBadge variant="success" dot>
                              Berhasil
                            </StatusBadge>
                          ) : (
                            <div title={tx.cancelReason || ''}>
                              <StatusBadge variant="danger" dot>
                                Dibatalkan
                              </StatusBadge>
                              {tx.cancelReason && (
                                <p className="text-[10px] text-poci-red truncate max-w-[130px] mt-0.5">
                                  Alasan: {tx.cancelReason}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Lihat Detail & Cetak Ulang Struk"
                              onClick={() => setSelectedTx(tx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-poci-cream hover:bg-poci-cream-dark text-poci-brown font-bold text-[11px] whitespace-nowrap transition"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Struk
                            </button>
                            {canCancel && tx.status === 'COMPLETED' && (
                              <button
                                type="button"
                                title="Batalkan / Koreksi Transaksi"
                                onClick={() => {
                                  setCancelTarget(tx);
                                  setCancelReason('');
                                  setRestoreStock(true);
                                }}
                                className="p-1.5 rounded-xl text-stone-400 hover:text-poci-red hover:bg-poci-red-soft transition"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              onPageChange={(p) => setPage(p)}
            />
          </>
        )}
      </div>

      {/* Receipt Viewer & Reprint Modal */}
      <ReceiptModal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
        settings={settings}
      />

      {/* Cancel Transaction Modal (Business Rule 10) */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Batalkan Transaksi ${cancelTarget?.transactionNumber || ''}`}
        subtitle="Pembatalan transaksi wajib mencantumkan alasan yang dicatat dalam log audit"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmCancel} className="space-y-4 text-xs">
          <div className="p-3 rounded-2xl bg-poci-red-soft/60 border border-poci-red/20 text-poci-red">
            Total transaksi sebesar{' '}
            <strong>{formatRupiah(cancelTarget?.totalAmount || 0)}</strong> tidak akan dihitung
            dalam laporan pendapatan setelah dibatalkan.
          </div>

          <div>
            <label className="block font-bold text-stone-700 mb-1">
              Alasan Pembatalan / Koreksi *
            </label>
            <textarea
              rows={3}
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Contoh: Kesalahan input varian pesanan oleh kasir, dibuatkan transaksi baru..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-poci-red"
            />
          </div>

          <label className="inline-flex items-start gap-2 font-semibold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={restoreStock}
              onChange={(e) => setRestoreStock(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#39845C]"
            />
            <span>
              Kembalikan stok bahan baku sesuai komposisi resep transaksi ini (pilih jika minuman
              belum sempat dibuat)
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={cancelling}
              className="px-5 py-2 rounded-xl bg-poci-red hover:bg-red-600 text-white font-extrabold"
            >
              {cancelling ? 'Membatalkan...' : 'Konfirmasi Pembatalan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
