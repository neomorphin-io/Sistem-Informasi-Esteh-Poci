import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  ChevronRight,
  ChevronDown,
  FileText,
  Clock,
  CheckCircle2,
  Truck,
  Edit3,
  Trash2,
  PackageCheck,
  XCircle,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { formatRupiah, formatDate, formatNumber, todayISO } from '../../utils/formatters';
import {
  StatusBadge,
  Modal,
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
} from '../../components/ui';
import { useToast } from '../../hooks/useToast';

export default function PurchasesPage() {
  const { showToast } = useToast();

  const [tab, setTab] = useState('purchases'); // purchases | suppliers
  const [purchases, setPurchases] = useState([]);
  const [summary, setSummary] = useState({});
  const [suppliers, setSuppliers] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState([]);

  // Purchase Order Modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [savingPo, setSavingPo] = useState(false);
  const [poForm, setPoForm] = useState({
    supplierId: '',
    purchaseDate: todayISO(),
    notes: '',
    receiveImmediately: false,
    items: [{ ingredientId: '', quantity: '', unitPrice: '' }],
  });

  // Supplier Modal
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [supForm, setSupForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
  });

  const [confirmAction, setConfirmAction] = useState(null); // { type: 'receive'|'cancel'|'deleteSupplier', item }

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [poRes, supRes, ingRes] = await Promise.all([
        api.get('/purchases', { params: { search, status: statusFilter } }),
        api.get('/purchases/suppliers', { params: { search: tab === 'suppliers' ? search : '' } }),
        api.get('/inventory/ingredients'),
      ]);
      setPurchases(poRes.data.data || []);
      setSummary(poRes.data.meta || {});
      setSuppliers(supRes.data.data || []);
      setIngredients(ingRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const expandAll = (expand) => {
    setExpandedIds(expand ? purchases.map((p) => p.id) : []);
  };

  const openCreatePo = () => {
    setPoForm({
      supplierId: suppliers[0]?.id || '',
      purchaseDate: todayISO(),
      notes: '',
      receiveImmediately: false,
      items: [
        {
          ingredientId: ingredients[0]?.id || '',
          quantity: '',
          unitPrice: ingredients[0]?.costPerUnit || '',
        },
      ],
    });
    setPoModalOpen(true);
  };

  const poTotal = poForm.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  );

  const handleSavePo = async (e) => {
    e.preventDefault();
    const validItems = poForm.items.filter(
      (i) => i.ingredientId && Number(i.quantity) > 0 && Number(i.unitPrice) >= 0
    );
    if (!poForm.supplierId || validItems.length === 0) {
      showToast('Pilih pemasok dan tambahkan minimal 1 bahan baku.', 'error');
      return;
    }
    setSavingPo(true);
    try {
      await api.post('/purchases', {
        supplierId: Number(poForm.supplierId),
        purchaseDate: poForm.purchaseDate,
        notes: poForm.notes,
        receiveImmediately: poForm.receiveImmediately,
        items: validItems,
      });
      showToast('Catatan pembelian bahan baku berhasil dibuat.');
      setPoModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingPo(false);
    }
  };

  const handleSaveSupplier = async (e) => {
    e.preventDefault();
    try {
      if (editingSupplier) {
        await api.put(`/purchases/suppliers/${editingSupplier.id}`, supForm);
        showToast('Data pemasok diperbarui.');
      } else {
        await api.post('/purchases/suppliers', supForm);
        showToast('Pemasok baru berhasil ditambahkan.');
      }
      setSupModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    try {
      if (confirmAction.type === 'receive') {
        await api.post(`/purchases/${confirmAction.item.id}/receive`);
        showToast(
          `Barang ${confirmAction.item.purchaseNumber} diterima! Stok bahan baku otomatis bertambah.`
        );
      } else if (confirmAction.type === 'cancel') {
        await api.post(`/purchases/${confirmAction.item.id}/cancel`);
        showToast(`Pembelian ${confirmAction.item.purchaseNumber} dibatalkan.`);
      } else if (confirmAction.type === 'deleteSupplier') {
        await api.delete(`/purchases/suppliers/${confirmAction.item.id}`);
        showToast(`Pemasok "${confirmAction.item.name}" dihapus.`);
      }
      setConfirmAction(null);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
      setConfirmAction(null);
    }
  };

  if (loading && purchases.length === 0 && suppliers.length === 0) {
    return <LoadingSkeleton rows={7} />;
  }
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-5">
      {/* Top Header matching PDF Page 5 Bottom (Pesto Purchase Orders) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-extrabold text-stone-900">Purchase Orders & Pemasok</h3>
          <p className="text-xs text-stone-500">
            Kelola pesanan pembelian bahan baku dan konfirmasi penerimaan barang dari pemasok
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-white p-1 rounded-xl border border-stone-200 flex">
            <button
              type="button"
              onClick={() => setTab('purchases')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                tab === 'purchases'
                  ? 'bg-poci-brown text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Pembelian (PO)
            </button>
            <button
              type="button"
              onClick={() => setTab('suppliers')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                tab === 'suppliers'
                  ? 'bg-poci-brown text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Pemasok ({suppliers.length})
            </button>
          </div>

          {tab === 'purchases' ? (
            <button
              type="button"
              onClick={openCreatePo}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-poci-green hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Buat PO Baru
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingSupplier(null);
                setSupForm({ name: '', contactPerson: '', phone: '', email: '', address: '' });
                setSupModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-extrabold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Pemasok
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Cards matching PDF Page 5 Bottom */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 shadow-card border border-stone-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500">Total PO</p>
            <p className="text-2xl font-extrabold text-stone-900 mt-1">
              {summary.totalOrders || 0}
            </p>
          </div>
          <FileText className="w-6 h-6 text-sky-600" />
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-card border border-stone-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500">Menunggu Diterima</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">
              {summary.pendingCount || 0}
            </p>
          </div>
          <Clock className="w-6 h-6 text-amber-500" />
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-card border border-stone-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500">Selesai Diterima</p>
            <p className="text-2xl font-extrabold text-poci-green mt-1">
              {summary.receivedCount || 0}
            </p>
          </div>
          <CheckCircle2 className="w-6 h-6 text-poci-green" />
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-card border border-stone-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500">Nilai PO Diterima</p>
            <p className="text-lg sm:text-xl font-extrabold text-stone-900 mt-1 truncate">
              {formatRupiah(summary.totalReceivedAmount || 0)}
            </p>
          </div>
          <Truck className="w-6 h-6 text-poci-orange" />
        </div>
      </div>

      {tab === 'purchases' ? (
        <>
          {/* Filter Bar matching PDF Page 5 Bottom */}
          <div className="bg-white rounded-2xl p-3.5 shadow-card border border-stone-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari No. PO atau nama pemasok..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-poci-orange"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white"
              >
                <option value="all">Semua Status</option>
                <option value="PENDING">Menunggu Penerimaan</option>
                <option value="RECEIVED">Telah Diterima</option>
                <option value="CANCELLED">Dibatalkan</option>
              </select>
            </div>

            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => expandAll(false)}
                className={`px-3 py-1 rounded-lg transition ${
                  expandedIds.length === 0 ? 'bg-stone-900 text-white' : 'text-stone-600'
                }`}
              >
                Ringkas
              </button>
              <button
                type="button"
                onClick={() => expandAll(true)}
                className={`px-3 py-1 rounded-lg transition ${
                  expandedIds.length > 0 ? 'bg-stone-900 text-white' : 'text-stone-600'
                }`}
              >
                Detail
              </button>
            </div>
          </div>

          {/* Expandable Purchase Order Cards matching PDF Page 5 Bottom */}
          {purchases.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 shadow-card">
              <EmptyState
                icon={Truck}
                title="Belum ada catatan pembelian"
                description="Buat Purchase Order (PO) baru saat memesan bahan baku dari pemasok."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {purchases.map((po) => {
                const isExpanded = expandedIds.includes(po.id);
                return (
                  <div
                    key={po.id}
                    className="bg-white rounded-2xl shadow-card border border-stone-100 overflow-hidden transition"
                  >
                    <div
                      onClick={() => toggleExpand(po.id)}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-poci-cream/25"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="text-stone-400">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </span>
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-extrabold text-sm text-stone-900">
                              {po.purchaseNumber}
                            </span>
                            {po.status === 'RECEIVED' ? (
                              <StatusBadge variant="success" dot>
                                Completed / Diterima
                              </StatusBadge>
                            ) : po.status === 'PENDING' ? (
                              <StatusBadge variant="warning" dot>
                                Menunggu Penerimaan
                              </StatusBadge>
                            ) : (
                              <StatusBadge variant="danger" dot>
                                Dibatalkan
                              </StatusBadge>
                            )}
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5">{po.supplier?.name}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-6 text-xs">
                        <div className="text-right">
                          <p className="text-[11px] text-stone-400">Total Pembelian</p>
                          <p className="font-extrabold text-sm text-stone-900">
                            {formatRupiah(po.totalAmount)}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="text-[11px] text-stone-400">Jenis Bahan</p>
                          <p className="font-bold text-stone-800">{po.details?.length || 0}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-stone-400">Tanggal PO</p>
                          <p className="font-semibold text-stone-700">
                            {formatDate(po.purchaseDate)}
                          </p>
                        </div>

                        {po.status === 'PENDING' && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'receive', item: po })}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-poci-green hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm transition"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                              Konfirmasi Diterima
                            </button>
                            <button
                              type="button"
                              title="Batalkan PO"
                              onClick={() => setConfirmAction({ type: 'cancel', item: po })}
                              className="p-2 rounded-xl text-stone-400 hover:text-poci-red hover:bg-poci-red-soft"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-6 pb-5 pt-2 bg-stone-50/70 border-t border-stone-100 text-xs">
                        {po.notes && (
                          <p className="text-stone-500 italic mb-2.5">Catatan: {po.notes}</p>
                        )}
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-stone-200/70 text-[11px] font-bold text-stone-400 uppercase">
                              <th className="py-2">Bahan Baku</th>
                              <th className="py-2">Jumlah</th>
                              <th className="py-2">Harga Satuan</th>
                              <th className="py-2 text-right">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-200/50">
                            {(po.details || []).map((d) => (
                              <tr key={d.id}>
                                <td className="py-2 font-bold text-stone-800">
                                  {d.ingredient?.name}
                                </td>
                                <td className="py-2 text-stone-700">
                                  {formatNumber(d.quantity)} {d.ingredient?.unit}
                                </td>
                                <td className="py-2 text-stone-600">
                                  {formatRupiah(d.unitPrice)}
                                </td>
                                <td className="py-2 text-right font-extrabold text-stone-800">
                                  {formatRupiah(d.subtotal)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Suppliers Directory Tab */
        <div className="bg-white rounded-3xl p-6 shadow-card border border-stone-100">
          {suppliers.length === 0 ? (
            <EmptyState title="Belum ada data pemasok" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3 pr-3">Pemasok</th>
                    <th className="py-3 px-3">Kontak & Telepon</th>
                    <th className="py-3 px-3">Alamat</th>
                    <th className="py-3 px-3">Riwayat PO</th>
                    <th className="py-3 px-3">Total Pembelian</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {suppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-poci-cream/35">
                      <td className="py-3.5 pr-3">
                        <p className="font-extrabold text-stone-800">{s.name}</p>
                        <p className="text-[11px] text-stone-400">{s.code}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-semibold text-stone-700">{s.contactPerson || '-'}</p>
                        <p className="text-stone-500">{s.phone}</p>
                      </td>
                      <td className="py-3.5 px-3 text-stone-600 max-w-xs truncate">{s.address}</td>
                      <td className="py-3.5 px-3 font-bold text-stone-700">{s.purchaseCount} PO</td>
                      <td className="py-3.5 px-3 font-extrabold text-poci-brown">
                        {formatRupiah(s.totalSpent)}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSupplier(s);
                              setSupForm({
                                name: s.name,
                                contactPerson: s.contactPerson || '',
                                phone: s.phone,
                                email: s.email || '',
                                address: s.address,
                              });
                              setSupModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              s.purchaseCount > 0
                                ? showToast(
                                    'Pemasok memiliki riwayat pembelian terkait dan tidak dapat dihapus.',
                                    'error'
                                  )
                                : setConfirmAction({ type: 'deleteSupplier', item: s })
                            }
                            className={`p-1.5 rounded-lg ${
                              s.purchaseCount > 0
                                ? 'text-stone-300 cursor-not-allowed'
                                : 'text-stone-400 hover:text-poci-red hover:bg-poci-red-soft'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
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
      )}

      {/* Create Purchase Order Modal */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Buat Catatan Pembelian Bahan Baku (PO)"
        subtitle="Stok bahan baku hanya akan bertambah setelah barang dikonfirmasi diterima"
        maxWidth="max-w-2xl"
        footer={
          <>
            <div className="mr-auto text-xs">
              <span className="text-stone-500">Total Pembelian: </span>
              <strong className="text-base text-poci-brown">{formatRupiah(poTotal)}</strong>
            </div>
            <button
              type="button"
              onClick={() => setPoModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              form="po-form"
              disabled={savingPo}
              className="px-5 py-2.5 rounded-xl bg-poci-green hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm"
            >
              {savingPo ? 'Menyimpan...' : 'Simpan Pembelian'}
            </button>
          </>
        }
      >
        <form id="po-form" onSubmit={handleSavePo} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-stone-700 mb-1">Pilih Pemasok *</label>
              <select
                required
                value={poForm.supplierId}
                onChange={(e) => setPoForm((f) => ({ ...f, supplierId: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white font-semibold"
              >
                <option value="">-- Pilih Pemasok --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Tanggal Pembelian *</label>
              <input
                type="date"
                required
                value={poForm.purchaseDate}
                onChange={(e) => setPoForm((f) => ({ ...f, purchaseDate: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-stone-700">Daftar Bahan Baku Dibeli *</label>
              <button
                type="button"
                onClick={() =>
                  setPoForm((f) => ({
                    ...f,
                    items: [
                      ...f.items,
                      {
                        ingredientId: ingredients[0]?.id || '',
                        quantity: '',
                        unitPrice: ingredients[0]?.costPerUnit || '',
                      },
                    ],
                  }))
                }
                className="font-bold text-poci-orange-dark hover:underline"
              >
                + Tambah Baris Bahan
              </button>
            </div>

            {poForm.items.map((row, idx) => {
              const ing = ingredients.find((i) => i.id === Number(row.ingredientId));
              return (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-stone-50 border border-stone-100"
                >
                  <div className="col-span-5">
                    <select
                      value={row.ingredientId}
                      onChange={(e) => {
                        const chosen = ingredients.find((i) => i.id === Number(e.target.value));
                        const next = [...poForm.items];
                        next[idx] = {
                          ...next[idx],
                          ingredientId: e.target.value,
                          unitPrice: chosen ? chosen.costPerUnit : next[idx].unitPrice,
                        };
                        setPoForm((f) => ({ ...f, items: next }));
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-stone-200 bg-white font-semibold"
                    >
                      <option value="">-- Bahan --</option>
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder={`Jml (${ing?.unit || ''})`}
                      value={row.quantity}
                      onChange={(e) => {
                        const next = [...poForm.items];
                        next[idx] = { ...next[idx], quantity: e.target.value };
                        setPoForm((f) => ({ ...f, items: next }));
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-stone-200 bg-white"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Harga / satuan"
                      value={row.unitPrice}
                      onChange={(e) => {
                        const next = [...poForm.items];
                        next[idx] = { ...next[idx], unitPrice: e.target.value };
                        setPoForm((f) => ({ ...f, items: next }));
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-stone-200 bg-white"
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    {poForm.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPoForm((f) => ({
                            ...f,
                            items: f.items.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-stone-400 hover:text-poci-red"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div>
            <label className="block font-bold text-stone-700 mb-1">Catatan Pembelian</label>
            <input
              type="text"
              value={poForm.notes}
              onChange={(e) => setPoForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Contoh: Pengiriman kurir distributor pagi..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200"
            />
          </div>

          <label className="inline-flex items-center gap-2 font-bold text-poci-green cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={poForm.receiveImmediately}
              onChange={(e) =>
                setPoForm((f) => ({ ...f, receiveImmediately: e.target.checked }))
              }
              className="w-4 h-4 accent-[#39845C]"
            />
            Barang sudah diterima fisik sekarang (langsung tambahkan ke stok bahan baku)
          </label>
        </form>
      </Modal>

      {/* Supplier Modal */}
      <Modal
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        title={editingSupplier ? 'Edit Data Pemasok' : 'Tambah Pemasok Baru'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveSupplier} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Nama Pemasok *</label>
            <input
              type="text"
              required
              value={supForm.name}
              onChange={(e) => setSupForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="PT / Agen Pemasok Bahan"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-stone-700 mb-1">Nama Kontak PIC</label>
              <input
                type="text"
                value={supForm.contactPerson}
                onChange={(e) => setSupForm((f) => ({ ...f, contactPerson: e.target.value }))}
                placeholder="Pak Hendro"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Nomor Telepon *</label>
              <input
                type="text"
                required
                value={supForm.phone}
                onChange={(e) => setSupForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-stone-700 mb-1">Alamat Lengkap *</label>
            <textarea
              rows={2}
              required
              value={supForm.address}
              onChange={(e) => setSupForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Alamat pemasok..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSupModalOpen(false)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-poci-brown text-white font-extrabold"
            >
              Simpan Pemasok
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeConfirmedAction}
        danger={confirmAction?.type !== 'receive'}
        title={
          confirmAction?.type === 'receive'
            ? 'Konfirmasi Penerimaan Barang'
            : 'Konfirmasi Tindakan'
        }
        message={
          confirmAction?.type === 'receive'
            ? `Konfirmasi bahwa seluruh bahan baku pada ${confirmAction?.item?.purchaseNumber} telah diterima fisik? Stok bahan baku akan bertambah otomatis.`
            : confirmAction?.type === 'cancel'
            ? `Batalkan pesanan pembelian ${confirmAction?.item?.purchaseNumber}?`
            : `Hapus data pemasok "${confirmAction?.item?.name}"?`
        }
        confirmText={confirmAction?.type === 'receive' ? 'Ya, Barang Diterima' : 'Ya, Lanjutkan'}
      />
    </div>
  );
}
