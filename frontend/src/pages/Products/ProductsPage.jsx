import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  FlaskConical,
  Archive,
  ArchiveRestore,
  CupSoda,
  FolderKanban,
  Upload,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { formatRupiah, formatNumber, resolveAssetUrl } from '../../utils/formatters';
import {
  StatusBadge,
  Modal,
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
  Pagination,
} from '../../components/ui';
import { useToast } from '../../hooks/useToast';

const PRESET_DRINK_SVGS = [
  { label: 'Teh Original', url: '/drinks/original-tea.svg' },
  { label: 'Teh Tawar', url: '/drinks/plain-tea.svg' },
  { label: 'Milk Tea', url: '/drinks/milk-tea.svg' },
  { label: 'Matcha', url: '/drinks/matcha-tea.svg' },
  { label: 'Cincau Susu', url: '/drinks/cincau-milk.svg' },
  { label: 'Lemon Tea', url: '/drinks/lemon-tea.svg' },
  { label: 'Lychee Tea', url: '/drinks/lychee-tea.svg' },
  { label: 'Yakult Leci', url: '/drinks/yakult-tea.svg' },
  { label: 'Yakult Lemon', url: '/drinks/lemon-yakult.svg' },
  { label: 'Topping Jelly', url: '/drinks/jelly-topping.svg' },
];

export default function ProductsPage() {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('products'); // products | categories
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name_asc');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    sku: '',
    categoryId: '',
    costPrice: '',
    sellingPrice: '',
    description: '',
    imageUrl: '/drinks/original-tea.svg',
    isAvailable: true,
    variants: [],
  });

  // Dedicated Recipe Modal (PRD 3.6)
  const [recipeModalProduct, setRecipeModalProduct] = useState(null);
  const [recipeRows, setRecipeRows] = useState([]);
  const [savingRecipe, setSavingRecipe] = useState(false);

  // Category Modal
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '' });

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'product'|'category', item }

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prodRes, catRes, ingRes] = await Promise.all([
        api.get('/products', { params: { includeArchived: showArchived ? 'true' : 'false' } }),
        api.get('/products/categories'),
        api.get('/inventory/ingredients'),
      ]);
      setProducts(prodRes.data.data || []);
      setCategories(catRes.data.data || []);
      setIngredients(ingRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => {
      const matchSearch = !search.trim()
        ? true
        : p.name.toLowerCase().includes(search.toLowerCase()) ||
          (p.sku || '').toLowerCase().includes(search.toLowerCase());
      const matchCat = categoryFilter === 'all' || p.categoryId === Number(categoryFilter);
      const matchStatus = statusFilter === 'all' || p.stockStatus === statusFilter;
      return matchSearch && matchCat && matchStatus;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.sellingPrice) - Number(b.sellingPrice);
      if (sortBy === 'price_desc') return Number(b.sellingPrice) - Number(a.sellingPrice);
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [products, search, categoryFilter, statusFilter, sortBy]);

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE) || 1;
  const paginatedProducts = filteredProducts.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  const openCreateProduct = () => {
    setEditingProduct(null);
    setImageFile(null);
    setProductForm({
      name: '',
      sku: '',
      categoryId: categories[0]?.id || '',
      costPrice: '',
      sellingPrice: '',
      description: '',
      imageUrl: '/drinks/original-tea.svg',
      isAvailable: true,
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1 },
      ],
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (prod) => {
    setEditingProduct(prod);
    setImageFile(null);
    setProductForm({
      name: prod.name,
      sku: prod.sku || '',
      categoryId: prod.categoryId,
      costPrice: prod.costPrice,
      sellingPrice: prod.sellingPrice,
      description: prod.description || '',
      imageUrl: prod.imageUrl || '/drinks/original-tea.svg',
      isAvailable: prod.isAvailable,
      variants: (prod.variants || []).map((v) => ({
        id: v.id,
        name: v.name,
        priceAdjustment: v.priceAdjustment,
        costAdjustment: v.costAdjustment,
        recipeMultiplier: v.recipeMultiplier,
        isActive: v.isActive,
      })),
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.name.trim() || !productForm.categoryId) {
      showToast('Nama produk dan kategori wajib diisi.', 'error');
      return;
    }

    setSavingProduct(true);
    try {
      const formData = new FormData();
      formData.append('name', productForm.name.trim());
      formData.append('sku', productForm.sku.trim());
      formData.append('categoryId', String(productForm.categoryId));
      formData.append('costPrice', String(productForm.costPrice || 0));
      formData.append('sellingPrice', String(productForm.sellingPrice || 0));
      formData.append('description', productForm.description);
      formData.append('isAvailable', String(productForm.isAvailable));
      formData.append('variants', JSON.stringify(productForm.variants));

      if (imageFile) {
        formData.append('image', imageFile);
      } else if (productForm.imageUrl) {
        formData.append('imageUrl', productForm.imageUrl);
      }

      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Informasi produk berhasil diperbarui.');
      } else {
        await api.post('/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Produk baru berhasil ditambahkan.');
      }
      setProductModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleArchive = async (prod) => {
    try {
      await api.put(`/products/${prod.id}`, {
        isArchived: !prod.isArchived,
        isAvailable: prod.isArchived ? true : false,
      });
      showToast(
        prod.isArchived
          ? `Produk "${prod.name}" dikembalikan aktif.`
          : `Produk "${prod.name}" telah diarsipkan.`
      );
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const openRecipeModal = (prod) => {
    setRecipeModalProduct(prod);
    const existing = (prod.recipes || []).map((r) => ({
      ingredientId: r.ingredientId,
      quantity: r.quantity,
      variantId: r.variantId || '',
      notes: r.notes || '',
    }));
    setRecipeRows(
      existing.length > 0
        ? existing
        : [{ ingredientId: ingredients[0]?.id || '', quantity: '', variantId: '', notes: '' }]
    );
  };

  const handleSaveRecipes = async () => {
    if (!recipeModalProduct) return;
    const validRows = recipeRows.filter(
      (r) => r.ingredientId && Number(r.quantity) > 0
    );
    setSavingRecipe(true);
    try {
      await api.put(`/products/${recipeModalProduct.id}/recipes`, {
        recipes: validRows.map((r) => ({
          ingredientId: Number(r.ingredientId),
          quantity: Number(r.quantity),
          variantId: r.variantId ? Number(r.variantId) : null,
          notes: r.notes || null,
        })),
      });
      showToast(`Resep bahan baku "${recipeModalProduct.name}" berhasil disimpan.`);
      setRecipeModalProduct(null);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingRecipe(false);
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      showToast('Nama kategori wajib diisi.', 'error');
      return;
    }
    try {
      if (editingCategory) {
        await api.put(`/products/categories/${editingCategory.id}`, categoryForm);
        showToast('Kategori berhasil diperbarui.');
      } else {
        await api.post('/products/categories', categoryForm);
        showToast('Kategori baru berhasil ditambahkan.');
      }
      setCategoryModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'product') {
        await api.delete(`/products/${deleteTarget.item.id}`);
        showToast(`Produk "${deleteTarget.item.name}" berhasil dihapus.`);
      } else {
        await api.delete(`/products/categories/${deleteTarget.item.id}`);
        showToast(`Kategori "${deleteTarget.item.name}" berhasil dihapus.`);
      }
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
      setDeleteTarget(null);
    }
  };

  // Compute estimated HPP from current recipe rows in Recipe Modal
  const recipeEstimatedHpp = useMemo(() => {
    return recipeRows.reduce((sum, r) => {
      const ing = ingredients.find((i) => i.id === Number(r.ingredientId));
      if (!ing || !r.quantity) return sum;
      return sum + Number(ing.costPerUnit || 0) * Number(r.quantity || 0);
    }, 0);
  }, [recipeRows, ingredients]);

  if (loading && products.length === 0) return <LoadingSkeleton rows={7} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-5">
      {/* Main White Card Container matching PDF Page 3 Bottom (Product Management) */}
      <div className="bg-white rounded-3xl p-6 shadow-card border border-stone-100">
        {/* Top Tabs & Action Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-stone-100">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                activeTab === 'products'
                  ? 'bg-poci-brown text-white shadow-sm'
                  : 'bg-poci-cream text-stone-600 hover:bg-poci-cream-dark'
              }`}
            >
              <CupSoda className="w-4 h-4 shrink-0" />
              Daftar Produk ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                activeTab === 'categories'
                  ? 'bg-poci-brown text-white shadow-sm'
                  : 'bg-poci-cream text-stone-600 hover:bg-poci-cream-dark'
              }`}
            >
              <FolderKanban className="w-4 h-4 shrink-0" />
              Kategori ({categories.length})
            </button>
          </div>

          {activeTab === 'products' ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari produk / SKU..."
                  className="pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-poci-orange"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-white focus:outline-none"
              >
                <option value="all">Semua Status</option>
                <option value="IN_STOCK">Tersedia (In Stock)</option>
                <option value="LIMITED">Stok Terbatas</option>
                <option value="OUT_OF_STOCK">Bahan Habis</option>
                <option value="INACTIVE">Nonaktif / Arsip</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-white focus:outline-none"
              >
                <option value="all">Semua Kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-white focus:outline-none"
              >
                <option value="name_asc">Urut: Nama A-Z</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
              </select>

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 px-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="rounded accent-[#693D2A]"
                />
                Arsip
              </label>

              <button
                type="button"
                onClick={openCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-extrabold shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                Tambah Produk
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setCategoryForm({ name: '', description: '' });
                setCategoryModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-extrabold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Kategori
            </button>
          )}
        </div>

        {/* Tab 1: Product Listing Table matching PDF Page 3 Bottom */}
        {activeTab === 'products' ? (
          paginatedProducts.length === 0 ? (
            <EmptyState
              icon={CupSoda}
              title="Belum ada produk sesuai filter"
              description="Tambahkan menu minuman baru atau sesuaikan filter pencarian Anda."
            />
          ) : (
            <>
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                      <th className="py-3.5 pr-3">Gambar</th>
                      <th className="py-3.5 px-3">Nama Produk</th>
                      <th className="py-3.5 px-3">Kategori</th>
                      <th className="py-3.5 px-3">Est. Porsi</th>
                      <th className="py-3.5 px-3">HPP</th>
                      <th className="py-3.5 px-3">Harga Jual</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-3">Resep Bahan</th>
                      <th className="py-3.5 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {paginatedProducts.map((prod) => {
                      const badgeMap = {
                        IN_STOCK: { variant: 'success', text: 'In Stock' },
                        LIMITED: { variant: 'warning', text: 'Terbatas' },
                        OUT_OF_STOCK: { variant: 'danger', text: 'Out of Stock' },
                        INACTIVE: { variant: 'neutral', text: prod.isArchived ? 'Diarsipkan' : 'Nonaktif' },
                      };
                      const b = badgeMap[prod.stockStatus] || badgeMap.IN_STOCK;

                      return (
                        <tr key={prod.id} className="hover:bg-poci-cream/35 transition">
                          <td className="py-3 pr-3">
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-poci-cream border border-stone-200/60 flex items-center justify-center">
                              {prod.imageUrl ? (
                                <img
                                  src={resolveAssetUrl(prod.imageUrl)}
                                  alt={prod.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <CupSoda className="w-5 h-5 text-poci-brown" />
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-extrabold text-stone-800">{prod.name}</p>
                            <p className="text-[11px] text-stone-400">
                              {prod.sku || `ID-${prod.id}`} • {prod.variants?.length || 0} varian
                            </p>
                          </td>
                          <td className="py-3 px-3 font-medium text-stone-600">
                            {prod.category?.name || '-'}
                          </td>
                          <td className="py-3 px-3 font-bold text-stone-700">
                            {prod.maxProducible !== null ? `${prod.maxProducible} cup` : '∞'}
                          </td>
                          <td className="py-3 px-3 text-stone-500">
                            {formatRupiah(prod.costPrice)}
                          </td>
                          <td className="py-3 px-3 font-extrabold text-stone-800">
                            {formatRupiah(prod.sellingPrice)}
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge variant={b.variant}>{b.text}</StatusBadge>
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => openRecipeModal(prod)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-poci-orange-soft hover:bg-poci-orange hover:text-white text-poci-orange-dark font-bold text-[11px] whitespace-nowrap transition"
                            >
                              <FlaskConical className="w-3.5 h-3.5" />
                              {prod.recipes?.length || 0} Bahan
                            </button>
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="Edit Produk"
                                onClick={() => openEditProduct(prod)}
                                className="p-2 rounded-lg text-stone-500 hover:text-poci-brown hover:bg-stone-100 transition"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title={prod.isArchived ? 'Pulihkan Produk' : 'Arsipkan Produk'}
                                onClick={() => handleToggleArchive(prod)}
                                className="p-2 rounded-lg text-stone-500 hover:text-amber-700 hover:bg-amber-50 transition"
                              >
                                {prod.isArchived ? (
                                  <ArchiveRestore className="w-4 h-4" />
                                ) : (
                                  <Archive className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                title={
                                  prod.hasTransactions
                                    ? 'Produk memiliki riwayat transaksi (gunakan Arsip)'
                                    : 'Hapus Produk'
                                }
                                onClick={() =>
                                  prod.hasTransactions
                                    ? showToast(
                                        'Produk sudah digunakan pada transaksi historis dan tidak boleh dihapus permanen (Aturan Bisnis #9). Gunakan tombol Arsipkan.',
                                        'info'
                                      )
                                    : setDeleteTarget({ type: 'product', item: prod })
                                }
                                className={`p-2 rounded-lg transition ${
                                  prod.hasTransactions
                                    ? 'text-stone-300 cursor-not-allowed'
                                    : 'text-stone-400 hover:text-poci-red hover:bg-poci-red-soft'
                                }`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )
        ) : (
          /* Tab 2: Categories Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 rounded-2xl border border-stone-200/80 bg-poci-cream/30 flex items-start justify-between gap-3"
              >
                <div>
                  <h4 className="font-extrabold text-sm text-stone-800">{cat.name}</h4>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {cat.description || 'Kategori menu minuman Es Teh Poci'}
                  </p>
                  <span className="inline-block mt-2.5 px-2.5 py-0.5 rounded-full bg-white border border-stone-200 text-[11px] font-bold text-poci-brown">
                    {cat.productCount || 0} Produk Aktif
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(cat);
                      setCategoryForm({ name: cat.name, description: cat.description || '' });
                      setCategoryModalOpen(true);
                    }}
                    className="p-1.5 rounded-lg text-stone-500 hover:bg-white hover:text-poci-brown"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      cat.productCount > 0
                        ? showToast(
                            `Kategori "${cat.name}" masih digunakan oleh ${cat.productCount} produk.`,
                            'error'
                          )
                        : setDeleteTarget({ type: 'category', item: cat })
                    }
                    className="p-1.5 rounded-lg text-stone-400 hover:bg-white hover:text-poci-red"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? `Edit Produk — ${editingProduct.name}` : 'Tambah Produk Baru'}
        subtitle="Atur detail menu, HPP, harga jual, gambar, dan varian ukuran"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setProductModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              form="product-form"
              disabled={savingProduct}
              className="px-5 py-2.5 rounded-xl bg-poci-brown hover:bg-poci-brown-dark text-white text-xs font-extrabold shadow-sm disabled:opacity-60"
            >
              {savingProduct ? 'Menyimpan...' : 'Simpan Produk'}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSaveProduct} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-stone-700 mb-1">Nama Produk *</label>
              <input
                type="text"
                required
                value={productForm.name}
                onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Contoh: Es Teh Poci Original"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Kode SKU</label>
              <input
                type="text"
                value={productForm.sku}
                onChange={(e) => setProductForm((f) => ({ ...f, sku: e.target.value }))}
                placeholder="Contoh: POCI-011"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Kategori *</label>
              <select
                required
                value={productForm.categoryId}
                onChange={(e) => setProductForm((f) => ({ ...f, categoryId: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white"
              >
                <option value="">-- Pilih Kategori --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 font-bold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.isAvailable}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, isAvailable: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#39845C]"
                />
                Produk Tersedia Dijual di Kasir
              </label>
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">
                Harga Pokok Produksi / HPP (Rp) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={productForm.costPrice}
                onChange={(e) => setProductForm((f) => ({ ...f, costPrice: e.target.value }))}
                placeholder="2500"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Harga Jual (Rp) *</label>
              <input
                type="number"
                min="0"
                required
                value={productForm.sellingPrice}
                onChange={(e) => setProductForm((f) => ({ ...f, sellingPrice: e.target.value }))}
                placeholder="5000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-stone-700 mb-1">Deskripsi Produk</label>
            <textarea
              rows={2}
              value={productForm.description}
              onChange={(e) => setProductForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Keterangan singkat produk..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200"
            />
          </div>

          {/* Image Upload & Quick Illustration Picker */}
          <div className="p-3.5 rounded-2xl bg-poci-cream/50 border border-stone-200/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-stone-700">Gambar Produk</label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-poci-brown font-bold cursor-pointer hover:bg-stone-50">
                <Upload className="w-3.5 h-3.5" />
                Unggah File Gambar
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files?.[0]) setImageFile(e.target.files[0]);
                  }}
                  className="hidden"
                />
              </label>
            </div>
            {imageFile && (
              <p className="text-[11px] font-semibold text-poci-green">
                File dipilih: {imageFile.name}
              </p>
            )}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {PRESET_DRINK_SVGS.map((svg) => (
                <button
                  key={svg.url}
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setProductForm((f) => ({ ...f, imageUrl: svg.url }));
                  }}
                  className={`shrink-0 p-1 rounded-xl border transition ${
                    !imageFile && productForm.imageUrl === svg.url
                      ? 'border-poci-orange ring-2 ring-poci-orange/40 bg-white'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={svg.url} alt={svg.label} className="w-11 h-11 rounded-lg object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Variants Manager */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-stone-700">Varian Ukuran / Opsi Produk</label>
              <button
                type="button"
                onClick={() =>
                  setProductForm((f) => ({
                    ...f,
                    variants: [
                      ...f.variants,
                      {
                        name: '',
                        priceAdjustment: 0,
                        costAdjustment: 0,
                        recipeMultiplier: 1,
                      },
                    ],
                  }))
                }
                className="text-poci-orange-dark font-bold hover:underline"
              >
                + Tambah Varian
              </button>
            </div>
            {productForm.variants.map((v, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center bg-stone-50 p-2.5 rounded-xl border border-stone-100"
              >
                <div className="col-span-5">
                  <input
                    type="text"
                    placeholder="Nama varian (mis: Jumbo 22 oz)"
                    value={v.name}
                    onChange={(e) => {
                      const next = [...productForm.variants];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setProductForm((f) => ({ ...f, variants: next }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    placeholder="+Harga Jual"
                    value={v.priceAdjustment}
                    onChange={(e) => {
                      const next = [...productForm.variants];
                      next[idx] = { ...next[idx], priceAdjustment: e.target.value };
                      setProductForm((f) => ({ ...f, variants: next }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    step="0.05"
                    placeholder="Pengali Resep (1.0)"
                    value={v.recipeMultiplier}
                    onChange={(e) => {
                      const next = [...productForm.variants];
                      next[idx] = { ...next[idx], recipeMultiplier: e.target.value };
                      setProductForm((f) => ({ ...f, variants: next }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white"
                  />
                </div>
                <div className="col-span-1 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      setProductForm((f) => ({
                        ...f,
                        variants: f.variants.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-stone-400 hover:text-poci-red"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </form>
      </Modal>

      {/* Dedicated Product Recipe Composer Modal (PRD 3.6) */}
      <Modal
        open={Boolean(recipeModalProduct)}
        onClose={() => setRecipeModalProduct(null)}
        title={`Resep Bahan Baku — ${recipeModalProduct?.name || ''}`}
        subtitle="Setiap transaksi berhasil akan mengurangi stok bahan baku secara otomatis sesuai takaran resep ini"
        maxWidth="max-w-2xl"
        footer={
          <>
            <div className="mr-auto text-xs">
              <span className="text-stone-500">Estimasi Biaya Bahan Resep: </span>
              <strong className="text-poci-brown">{formatRupiah(recipeEstimatedHpp)} / cup</strong>
            </div>
            <button
              type="button"
              onClick={() => setRecipeModalProduct(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={savingRecipe}
              onClick={handleSaveRecipes}
              className="px-5 py-2.5 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-extrabold shadow-sm"
            >
              {savingRecipe ? 'Menyimpan...' : 'Simpan Resep'}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-stone-700">Daftar Komposisi Bahan Baku per Porsi</span>
            <button
              type="button"
              onClick={() =>
                setRecipeRows((prev) => [
                  ...prev,
                  {
                    ingredientId: ingredients[0]?.id || '',
                    quantity: '',
                    variantId: '',
                    notes: '',
                  },
                ])
              }
              className="px-3 py-1.5 rounded-xl bg-poci-cream text-poci-brown font-bold hover:bg-poci-cream-dark"
            >
              + Tambah Bahan Baku
            </button>
          </div>

          {recipeRows.map((row, idx) => {
            const selectedIng = ingredients.find((i) => i.id === Number(row.ingredientId));
            return (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2.5 items-center p-3 rounded-2xl bg-stone-50 border border-stone-100"
              >
                <div className="col-span-6">
                  <label className="block text-[10px] font-bold text-stone-400 mb-1">
                    Bahan Baku
                  </label>
                  <select
                    value={row.ingredientId}
                    onChange={(e) => {
                      const next = [...recipeRows];
                      next[idx] = { ...next[idx], ingredientId: e.target.value };
                      setRecipeRows(next);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold"
                  >
                    <option value="">-- Pilih Bahan --</option>
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} (Stok: {formatNumber(ing.currentStock)} {ing.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-4">
                  <label className="block text-[10px] font-bold text-stone-400 mb-1">
                    Takaran ({selectedIng?.unit || 'satuan'})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.quantity}
                    onChange={(e) => {
                      const next = [...recipeRows];
                      next[idx] = { ...next[idx], quantity: e.target.value };
                      setRecipeRows(next);
                    }}
                    placeholder="Contoh: 120"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-bold"
                  />
                </div>
                <div className="col-span-2 text-right pt-4">
                  <button
                    type="button"
                    onClick={() => setRecipeRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 rounded-xl text-stone-400 hover:text-poci-red hover:bg-white"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Category Add/Edit Modal */}
      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={editingCategory ? 'Ubah Kategori' : 'Tambah Kategori Produk'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveCategory} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Nama Kategori *</label>
            <input
              type="text"
              required
              value={categoryForm.name}
              onChange={(e) => setCategoryForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Contoh: Fruit Tea Series"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <div>
            <label className="block font-bold text-stone-700 mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={categoryForm.description}
              onChange={(e) => setCategoryForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Keterangan kategori..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCategoryModalOpen(false)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-poci-brown text-white font-bold"
            >
              Simpan Kategori
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        danger
        title="Konfirmasi Penghapusan"
        message={`Apakah Anda yakin ingin menghapus ${
          deleteTarget?.type === 'product' ? 'produk' : 'kategori'
        } "${deleteTarget?.item?.name}" secara permanen?`}
        confirmText="Ya, Hapus"
      />
    </div>
  );
}
