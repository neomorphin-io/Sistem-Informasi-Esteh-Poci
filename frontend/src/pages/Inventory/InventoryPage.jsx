import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  ArrowDownCircle,
  ArrowUpCircle,
  SlidersHorizontal,
  History,
  Search,
  Edit3,
  Trash2,
  Boxes,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { extractErrorMessage } from '../../services/api';
import { formatRupiah, formatNumber, formatDate } from '../../utils/formatters';
import {
  StatusBadge,
  Modal,
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
} from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';

export default function InventoryPage() {
  const { showToast } = useToast();
  const { user } = useAuth();

  const [activeView, setActiveView] = useState('stock'); // stock | movements
  const [ingredients, setIngredients] = useState([]);
  const [meta, setMeta] = useState({});
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [movementFilterType, setMovementFilterType] = useState('all');

  // Add / Edit Ingredient Modal
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [editingIng, setEditingIng] = useState(null);
  const [ingForm, setIngForm] = useState({
    name: '',
    unit: 'ml',
    currentStock: '',
    minimumStock: '',
    costPerUnit: '',
    notes: '',
  });

  // Record Stock Movement Modal (IN / OUT / ADJUSTMENT)
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [moveForm, setMoveForm] = useState({
    ingredientId: '',
    movementType: 'IN',
    quantity: '',
    actualStock: '',
    notes: '',
  });
  const [savingMove, setSavingMove] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ingRes, movRes] = await Promise.all([
        api.get('/inventory/ingredients', { params: { search } }),
        api.get('/inventory/movements', {
          params: { movementType: movementFilterType, limit: 150 },
        }),
      ]);
      setIngredients(ingRes.data.data || []);
      setMeta(ingRes.data.meta || {});
      setMovements(movRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, movementFilterType]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const lowStockItems = ingredients.filter((i) => i.status !== 'SAFE');

  // Chart data matching PDF Page 4 (Green healthy bars vs Red low-stock bars)
  const chartData = ingredients.slice(0, 15).map((ing) => ({
    name: ing.name.length > 13 ? `${ing.name.slice(0, 12)}…` : ing.name,
    fullName: ing.name,
    unit: ing.unit,
    current: ing.currentStock,
    min: ing.minimumStock,
    ratio: ing.stockRatio,
    isLow: ing.status !== 'SAFE',
  }));

  const openMovementModal = (ing = null, type = 'IN') => {
    setMoveForm({
      ingredientId: ing ? ing.id : ingredients[0]?.id || '',
      movementType: type,
      quantity: '',
      actualStock: ing ? String(ing.currentStock) : '',
      notes: '',
    });
    setMoveModalOpen(true);
  };

  const handleSaveIngredient = async (e) => {
    e.preventDefault();
    try {
      if (editingIng) {
        await api.put(`/inventory/ingredients/${editingIng.id}`, {
          name: ingForm.name,
          unit: ingForm.unit,
          minimumStock: Number(ingForm.minimumStock || 0),
          costPerUnit: Number(ingForm.costPerUnit || 0),
          notes: ingForm.notes,
        });
        showToast('Bahan baku berhasil diperbarui.');
      } else {
        await api.post('/inventory/ingredients', {
          name: ingForm.name,
          unit: ingForm.unit,
          currentStock: Number(ingForm.currentStock || 0),
          minimumStock: Number(ingForm.minimumStock || 0),
          costPerUnit: Number(ingForm.costPerUnit || 0),
          notes: ingForm.notes,
        });
        showToast('Bahan baku baru berhasil ditambahkan.');
      }
      setIngModalOpen(false);
      loadInventory();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleSaveMovement = async (e) => {
    e.preventDefault();
    setSavingMove(true);
    try {
      await api.post('/inventory/movements', {
        ingredientId: Number(moveForm.ingredientId),
        movementType: moveForm.movementType,
        quantity: moveForm.movementType !== 'ADJUSTMENT' ? Number(moveForm.quantity) : undefined,
        actualStock:
          moveForm.movementType === 'ADJUSTMENT' ? Number(moveForm.actualStock) : undefined,
        notes: moveForm.notes,
      });
      showToast('Perubahan stok bahan baku berhasil dicatat.');
      setMoveModalOpen(false);
      loadInventory();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingMove(false);
    }
  };

  const handleDeleteIng = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/inventory/ingredients/${deleteTarget.id}`);
      showToast(`Bahan baku "${deleteTarget.name}" dihapus.`);
      setDeleteTarget(null);
      loadInventory();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
      setDeleteTarget(null);
    }
  };

  if (loading && ingredients.length === 0) return <LoadingSkeleton rows={8} />;
  if (error) return <ErrorState message={error} onRetry={loadInventory} />;

  return (
    <div className="space-y-5">
      {/* Main Container Card matching PDF Page 4 (Stock des ingrédients) */}
      <div className="bg-white rounded-3xl p-6 shadow-card border border-stone-100 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold text-stone-900">Stok Bahan Baku</h3>
            <p className="text-xs text-stone-400">
              Pemantauan stok aktual, batas minimum, dan pencatatan mutasi bahan baku
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView(activeView === 'stock' ? 'movements' : 'stock')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-stone-200 hover:bg-poci-cream text-xs font-bold text-stone-700 transition"
            >
              <History className="w-3.5 h-3.5" />
              {activeView === 'stock' ? 'Riwayat Pergerakan' : '← Kembali ke Daftar Stok'}
            </button>

            <button
              type="button"
              onClick={() => openMovementModal(null, 'IN')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-stone-900 hover:bg-poci-brown text-white text-xs font-extrabold shadow-sm transition"
            >
              Catat Stok Masuk/Keluar
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingIng(null);
                setIngForm({
                  name: '',
                  unit: 'ml',
                  currentStock: '',
                  minimumStock: '',
                  costPerUnit: '',
                  notes: '',
                });
                setIngModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-extrabold shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Bahan Baru
            </button>
          </div>
        </div>

        {/* 3 Pastel Summary Banner Cards matching PDF Page 4 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl p-4 bg-[#EAF6EE] border border-poci-green/15">
            <p className="text-xs font-bold text-poci-green">Nilai Persediaan Bahan</p>
            <p className="text-2xl font-extrabold text-stone-900 mt-1">
              {formatRupiah(meta.totalInventoryValue || 0)}
            </p>
          </div>
          <div className="rounded-2xl p-4 bg-[#EBF3FE] border border-sky-200/60">
            <p className="text-xs font-bold text-sky-700">Bahan Baku Terdaftar</p>
            <p className="text-2xl font-extrabold text-stone-900 mt-1">
              {meta.totalIngredients || ingredients.length} bahan baku
            </p>
          </div>
          <div className="rounded-2xl p-4 bg-[#FDECEC] border border-poci-red/20">
            <p className="text-xs font-bold text-poci-red">Stok Perlu Restock</p>
            <p className="text-2xl font-extrabold text-poci-red mt-1">
              {meta.lowStockCount || lowStockItems.length} bahan baku
            </p>
          </div>
        </div>

        {activeView === 'stock' ? (
          <>
            {/* Priority Low-Stock Alert Rows matching PDF Page 4 top rows */}
            {lowStockItems.length > 0 && (
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/35 overflow-hidden">
                <div className="px-4 py-2.5 bg-amber-100/50 border-b border-amber-200/60 flex items-center justify-between text-xs font-bold text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-poci-red" />
                    Peringatan Bahan Baku Hampir Habis / Di Bawah Minimum
                  </span>
                  <span>Segera Lakukan Restock</span>
                </div>
                <div className="divide-y divide-amber-100 text-xs">
                  {lowStockItems.map((ing) => (
                    <div
                      key={ing.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <span className="font-bold text-stone-800 underline decoration-stone-300">
                        {ing.name}
                      </span>
                      <div className="flex items-center gap-4">
                        <span className="font-extrabold text-stone-800">
                          {formatNumber(ing.currentStock)} {ing.unit}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-amber-200/70 text-amber-900 text-[11px] font-bold">
                          Min: {formatNumber(ing.minimumStock)} {ing.unit} • Segera Restock
                        </span>
                        <button
                          type="button"
                          onClick={() => openMovementModal(ing, 'IN')}
                          className="text-poci-brown font-extrabold hover:underline"
                        >
                          + Tambah Stok
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Visual Stock Ratio Bar Chart matching PDF Page 4 (Green vs Red rounded vertical bars) */}
            {chartData.length > 0 && (
              <div className="p-4 rounded-2xl border border-stone-100 bg-stone-50/50">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-stone-700">
                    Indikator Ketersediaan Stok terhadap Batas Minimum (%)
                  </p>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} barSize={18}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECE7E1" />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#78716C' }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#78716C' }}
                      />
                      <Tooltip
                        formatter={(_val, _name, props) => [
                          `${formatNumber(props.payload.current)} ${props.payload.unit} (Min: ${formatNumber(props.payload.min)} ${props.payload.unit})`,
                          props.payload.fullName,
                        ]}
                      />
                      <Bar dataKey="ratio" radius={[8, 8, 0, 0]}>
                        {chartData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.isLow ? '#D9534F' : '#39845C'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center gap-4 mt-2 text-[11px] font-semibold text-stone-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-poci-green" />
                    Stok Aman
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-poci-red" />
                    Stok Menipis / Habis
                  </span>
                </div>
              </div>
            )}

            {/* Search & Full Ingredients Table */}
            <div className="flex items-center justify-between gap-3">
              <div className="relative w-full max-w-xs">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau kode bahan..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-poci-orange"
                />
              </div>
            </div>

            {ingredients.length === 0 ? (
              <EmptyState icon={Boxes} title="Belum ada bahan baku" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                      <th className="py-3 pr-3">Nama Bahan Baku</th>
                      <th className="py-3 px-3">Stok Saat Ini</th>
                      <th className="py-3 px-3">Batas Minimum</th>
                      <th className="py-3 px-3">Status Stok</th>
                      <th className="py-3 px-3">Harga / Satuan</th>
                      <th className="py-3 pl-3 text-right">Aksi Cepat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {ingredients.map((ing) => (
                      <tr key={ing.id} className="hover:bg-poci-cream/35 transition">
                        <td className="py-3.5 pr-3">
                          <p className="font-bold text-stone-800 underline decoration-stone-200">
                            {ing.name}
                          </p>
                          <p className="text-[11px] text-stone-400">
                            {ing.code} • Dipakai di {ing.usedInProductsCount} resep
                          </p>
                        </td>
                        <td className="py-3.5 px-3 font-extrabold text-stone-800">
                          {formatNumber(ing.currentStock)} {ing.unit}
                        </td>
                        <td className="py-3.5 px-3 text-stone-500">
                          {formatNumber(ing.minimumStock)} {ing.unit}
                        </td>
                        <td className="py-3.5 px-3">
                          {ing.status === 'SAFE' ? (
                            <StatusBadge variant="success" dot>
                              Stok Aman
                            </StatusBadge>
                          ) : ing.status === 'LOW_STOCK' ? (
                            <StatusBadge variant="warning" dot>
                              Hampir Habis
                            </StatusBadge>
                          ) : (
                            <StatusBadge variant="danger" dot>
                              Stok Habis
                            </StatusBadge>
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-stone-700">
                          {formatRupiah(ing.costPerUnit)} / {ing.unit}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Stok Masuk"
                              onClick={() => openMovementModal(ing, 'IN')}
                              className="p-1.5 rounded-lg text-poci-green hover:bg-poci-green-soft"
                            >
                              <ArrowDownCircle className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Stok Keluar"
                              onClick={() => openMovementModal(ing, 'OUT')}
                              className="p-1.5 rounded-lg text-poci-orange-dark hover:bg-poci-orange-soft"
                            >
                              <ArrowUpCircle className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Penyesuaian Stok Opname"
                              onClick={() => openMovementModal(ing, 'ADJUSTMENT')}
                              className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-50"
                            >
                              <SlidersHorizontal className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Ubah Bahan Baku"
                              onClick={() => {
                                setEditingIng(ing);
                                setIngForm({
                                  name: ing.name,
                                  unit: ing.unit,
                                  currentStock: ing.currentStock,
                                  minimumStock: ing.minimumStock,
                                  costPerUnit: ing.costPerUnit,
                                  notes: ing.notes || '',
                                });
                                setIngModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {['OWNER', 'ADMIN'].includes(user?.role) && (
                              <button
                                type="button"
                                title="Hapus Bahan Baku"
                                onClick={() => setDeleteTarget(ing)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-poci-red hover:bg-poci-red-soft"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          /* Stock Movements Log View */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-stone-800">
                Riwayat Pergerakan Stok Bahan Baku
              </h4>
              <select
                value={movementFilterType}
                onChange={(e) => setMovementFilterType(e.target.value)}
                className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white"
              >
                <option value="all">Semua Jenis Mutasi</option>
                <option value="IN">Stok Masuk Manual</option>
                <option value="OUT">Stok Keluar Manual</option>
                <option value="SALE">Pengurangan Penjualan POS</option>
                <option value="PURCHASE">Penerimaan Pembelian PO</option>
                <option value="ADJUSTMENT">Penyesuaian Stok Opname</option>
                <option value="VOID_RESTORE">Pengembalian Batal Transaksi</option>
              </select>
            </div>

            {movements.length === 0 ? (
              <EmptyState title="Belum ada riwayat pergerakan stok" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                      <th className="py-3 pr-3">Waktu</th>
                      <th className="py-3 px-3">Bahan Baku</th>
                      <th className="py-3 px-3">Tipe</th>
                      <th className="py-3 px-3">Perubahan</th>
                      <th className="py-3 px-3">Stok Sebelum → Sesudah</th>
                      <th className="py-3 px-3">Petugas</th>
                      <th className="py-3 pl-3">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {movements.map((m) => {
                      const isPositive = Number(m.quantity) >= 0;
                      return (
                        <tr key={m.id} className="hover:bg-poci-cream/30">
                          <td className="py-3 pr-3 text-stone-500">
                            {formatDate(m.createdAt, true)}
                          </td>
                          <td className="py-3 px-3 font-bold text-stone-800">
                            {m.ingredient?.name}
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge variant={isPositive ? 'success' : 'orange'}>
                              {m.movementType}
                            </StatusBadge>
                          </td>
                          <td
                            className={`py-3 px-3 font-extrabold ${
                              isPositive ? 'text-poci-green' : 'text-poci-red'
                            }`}
                          >
                            {isPositive ? '+' : ''}
                            {formatNumber(m.quantity)} {m.ingredient?.unit}
                          </td>
                          <td className="py-3 px-3 text-stone-600">
                            {formatNumber(m.stockBefore)} →{' '}
                            <strong>{formatNumber(m.stockAfter)}</strong> {m.ingredient?.unit}
                          </td>
                          <td className="py-3 px-3 text-stone-600">{m.user?.fullName || '-'}</td>
                          <td className="py-3 pl-3 text-stone-500">{m.notes || '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Ingredient Create/Edit Modal */}
      <Modal
        open={ingModalOpen}
        onClose={() => setIngModalOpen(false)}
        title={editingIng ? `Edit Bahan Baku — ${editingIng.name}` : 'Tambah Bahan Baku Baru'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveIngredient} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Nama Bahan Baku *</label>
            <input
              type="text"
              required
              value={ingForm.name}
              onChange={(e) => setIngForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Contoh: Biang Teh Poci Melati"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-stone-700 mb-1">Satuan *</label>
              <select
                value={ingForm.unit}
                onChange={(e) => setIngForm((f) => ({ ...f, unit: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white"
              >
                <option value="ml">ml (Mililiter)</option>
                <option value="gram">gram</option>
                <option value="pcs">pcs (Buah)</option>
                <option value="liter">liter</option>
                <option value="kg">kg (Kilogram)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Batas Minimum Stok *</label>
              <input
                type="number"
                min="0"
                required
                value={ingForm.minimumStock}
                onChange={(e) => setIngForm((f) => ({ ...f, minimumStock: e.target.value }))}
                placeholder="100"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!editingIng && (
              <div>
                <label className="block font-bold text-stone-700 mb-1">Stok Awal</label>
                <input
                  type="number"
                  min="0"
                  value={ingForm.currentStock}
                  onChange={(e) => setIngForm((f) => ({ ...f, currentStock: e.target.value }))}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                />
              </div>
            )}
            <div className={editingIng ? 'col-span-2' : ''}>
              <label className="block font-bold text-stone-700 mb-1">
                Harga Beli per Satuan (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={ingForm.costPerUnit}
                onChange={(e) => setIngForm((f) => ({ ...f, costPerUnit: e.target.value }))}
                placeholder="15"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIngModalOpen(false)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-poci-brown text-white font-extrabold"
            >
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        title="Catat Pergerakan / Penyesuaian Stok"
        subtitle="Setiap mutasi otomatis tercatat dalam riwayat pergerakan stok"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveMovement} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Pilih Bahan Baku *</label>
            <select
              required
              value={moveForm.ingredientId}
              onChange={(e) => setMoveForm((f) => ({ ...f, ingredientId: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white font-semibold"
            >
              {ingredients.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.name} (Stok saat ini: {formatNumber(ing.currentStock)} {ing.unit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-stone-700 mb-1">Jenis Pencatatan *</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'IN', label: 'Stok Masuk' },
                { id: 'OUT', label: 'Stok Keluar' },
                { id: 'ADJUSTMENT', label: 'Penyesuaian' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMoveForm((f) => ({ ...f, movementType: t.id }))}
                  className={`py-2 rounded-xl font-bold border transition ${
                    moveForm.movementType === t.id
                      ? 'bg-poci-brown text-white border-poci-brown'
                      : 'bg-white text-stone-600 border-stone-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {moveForm.movementType === 'ADJUSTMENT' ? (
            <div>
              <label className="block font-bold text-stone-700 mb-1">
                Jumlah Stok Fisik Aktual *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={moveForm.actualStock}
                onChange={(e) => setMoveForm((f) => ({ ...f, actualStock: e.target.value }))}
                placeholder="Masukkan hasil hitung stok opname fisik..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 font-bold"
              />
            </div>
          ) : (
            <div>
              <label className="block font-bold text-stone-700 mb-1">
                Jumlah {moveForm.movementType === 'IN' ? 'Masuk' : 'Keluar'} *
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={moveForm.quantity}
                onChange={(e) => setMoveForm((f) => ({ ...f, quantity: e.target.value }))}
                placeholder="Masukkan jumlah..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 font-bold"
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-stone-700 mb-1">Catatan / Alasan *</label>
            <input
              type="text"
              required
              value={moveForm.notes}
              onChange={(e) => setMoveForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Contoh: Tambahan stok gudang / Bahan tumpah / Stok opname harian"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMoveModalOpen(false)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingMove}
              className="px-5 py-2 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white font-extrabold"
            >
              {savingMove ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteIng}
        danger
        title="Hapus Bahan Baku"
        message={`Hapus bahan baku "${deleteTarget?.name}"?`}
      />
    </div>
  );
}
