import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Edit3,
  History,
  Award,
  Receipt,
  Phone,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { formatRupiah, formatDate, getInitials } from '../../utils/formatters';
import {
  StatCard,
  Modal,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
  StatusBadge,
} from '../../components/ui';
import ReceiptModal from '../../components/ReceiptModal';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';

export default function CustomersPage() {
  const { showToast } = useToast();
  const { settings } = useAuth();

  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' });

  // Purchases History Modal matching PDF Page 6 Top
  const [historyCustomer, setHistoryCustomer] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/customers', { params: { search } });
      setCustomers(res.data.data || []);
      setMeta(res.data.meta || {});
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingCustomer) {
        await api.put(`/customers/${editingCustomer.id}`, form);
        showToast('Data pelanggan berhasil diperbarui.');
      } else {
        await api.post('/customers', form);
        showToast('Pelanggan baru berhasil ditambahkan.');
      }
      setFormOpen(false);
      loadCustomers();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const openPurchaseHistory = async (cust) => {
    setLoadingHistory(true);
    setHistoryCustomer({ ...cust, transactions: [] });
    try {
      const res = await api.get(`/customers/${cust.id}`);
      setHistoryCustomer(res.data.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  if (loading && customers.length === 0) return <LoadingSkeleton rows={7} />;
  if (error) return <ErrorState message={error} onRetry={loadCustomers} />;

  const topCustomer = meta.topCustomers?.[0];

  return (
    <div className="space-y-5">
      {/* Header Bar matching PDF Page 6 Top (Customers Overview) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-extrabold text-stone-900">Customers Overview</h3>
          <p className="text-xs text-stone-500">
            Kelola direktori pelanggan dan pantau riwayat pembelian pelanggan setia
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor HP..."
              className="pl-9 pr-4 py-2 rounded-full bg-white border border-stone-200 text-xs focus:outline-none focus:border-poci-orange"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCustomer(null);
              setForm({ name: '', phone: '', email: '', address: '', notes: '' });
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-poci-brown hover:bg-poci-brown-dark text-white text-xs font-extrabold shadow-sm transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Tambah Pelanggan
          </button>
        </div>
      </div>

      {/* 3 Overview Cards matching PDF Page 6 Top */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Total Pelanggan"
          value={meta.totalCustomers || customers.length}
          subtitle="Terdaftar di database outlet"
          icon={Users}
          tone="orange"
        />
        <StatCard
          title="Pelanggan Baru Bulan Ini"
          value={meta.newThisMonth || 0}
          subtitle="Pertumbuhan pelanggan aktif"
          icon={UserPlus}
          tone="green"
        />
        <StatCard
          title="Top Pelanggan Outlet"
          value={topCustomer ? topCustomer.name : '-'}
          subtitle={
            topCustomer
              ? `Total Belanja: ${formatRupiah(topCustomer.totalSpent)}`
              : 'Belum ada transaksi pelanggan'
          }
          icon={Award}
          tone="brown"
        />
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-3xl p-6 shadow-card border border-stone-100">
        {customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada data pelanggan"
            description="Tambahkan pelanggan untuk memantau total pembelian dan riwayat pesanan."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                  <th className="py-3 pr-3">Pelanggan</th>
                  <th className="py-3 px-3">Nomor Telepon</th>
                  <th className="py-3 px-3">Jumlah Transaksi</th>
                  <th className="py-3 px-3">Total Pembelian</th>
                  <th className="py-3 px-3">Transaksi Terakhir</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-poci-cream/35 transition">
                    <td className="py-3.5 pr-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-poci-orange/15 text-poci-brown font-extrabold text-xs flex items-center justify-center shrink-0">
                          {getInitials(c.name)}
                        </div>
                        <div>
                          <p className="font-extrabold text-stone-800">{c.name}</p>
                          <p className="text-[11px] text-stone-400">{c.email || c.address || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-stone-700">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-stone-400" />
                        {c.phone || '-'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-bold text-stone-700">
                      {c.transactionCount} Transaksi
                    </td>
                    <td className="py-3.5 px-3 font-extrabold text-poci-brown">
                      {formatRupiah(c.totalSpent)}
                    </td>
                    <td className="py-3.5 px-3 text-stone-500">
                      {c.lastTransactionAt ? formatDate(c.lastTransactionAt, true) : '-'}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPurchaseHistory(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-poci-cream hover:bg-poci-orange hover:text-white text-poci-brown font-bold text-[11px] transition"
                        >
                          <History className="w-3.5 h-3.5" />
                          Riwayat Pembelian
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCustomer(c);
                            setForm({
                              name: c.name,
                              phone: c.phone || '',
                              email: c.email || '',
                              address: c.address || '',
                              notes: c.notes || '',
                            });
                            setFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Purchases History Modal matching PDF Page 6 Top overlay */}
      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={`Purchases History — ${historyCustomer?.name || ''}`}
        subtitle={`Total Belanja: ${formatRupiah(historyCustomer?.totalSpent || 0)} dari ${
          historyCustomer?.transactionCount || 0
        } transaksi berhasil`}
        maxWidth="max-w-3xl"
      >
        {loadingHistory ? (
          <LoadingSkeleton rows={4} />
        ) : !historyCustomer?.transactions?.length ? (
          <EmptyState
            title="Belum ada riwayat pembelian"
            description="Pelanggan ini belum tercatat pada transaksi penjualan."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase bg-stone-50/70">
                  <th className="py-3 px-3 rounded-l-xl">No. Transaksi / Produk</th>
                  <th className="py-3 px-3">Tanggal</th>
                  <th className="py-3 px-3">Jumlah</th>
                  <th className="py-3 px-3">Total Harga</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 rounded-r-xl text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {historyCustomer.transactions.map((tx) => {
                  const totalQty = (tx.details || []).reduce((s, d) => s + d.quantity, 0);
                  const names = (tx.details || [])
                    .map((d) => d.productNameSnapshot)
                    .join(', ');
                  return (
                    <tr key={tx.id} className="hover:bg-poci-cream/35">
                      <td className="py-3 px-3">
                        <p className="font-extrabold text-stone-800">{names || tx.transactionNumber}</p>
                        <p className="text-[11px] text-stone-400">#{tx.transactionNumber}</p>
                      </td>
                      <td className="py-3 px-3 text-stone-600">{formatDate(tx.createdAt)}</td>
                      <td className="py-3 px-3 font-semibold text-stone-700">{totalQty} Cup</td>
                      <td className="py-3 px-3 font-extrabold text-stone-800">
                        {formatRupiah(tx.totalAmount)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge
                          variant={tx.status === 'COMPLETED' ? 'success' : 'danger'}
                        >
                          {tx.status === 'COMPLETED' ? 'Berhasil' : 'Batal'}
                        </StatusBadge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(tx)}
                          className="w-8 h-8 rounded-full border border-stone-200 inline-flex items-center justify-center text-stone-600 hover:bg-poci-brown hover:text-white transition"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Add / Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCustomer ? 'Ubah Data Pelanggan' : 'Tambah Pelanggan Baru'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Nama Pelanggan *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Nama lengkap pelanggan"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-stone-700 mb-1">Nomor Telepon</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="0812xxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="opsional@email.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-stone-700 mb-1">Alamat</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Alamat pelanggan (opsional)"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-poci-brown text-white font-extrabold"
            >
              Simpan Pelanggan
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        open={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        transaction={selectedReceipt}
        settings={settings}
      />
    </div>
  );
}
