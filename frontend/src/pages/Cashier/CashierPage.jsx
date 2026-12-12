import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  User,
  UserPlus,
  X,
  Banknote,
  QrCode,
  AlertTriangle,
  MessageSquare,
  Check,
  CupSoda,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { formatRupiah, resolveAssetUrl } from '../../utils/formatters';
import { Modal, EmptyState, LoadingSkeleton, ErrorState } from '../../components/ui';
import ReceiptModal from '../../components/ReceiptModal';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';

const QUICK_NOTES = ['Normal Ice', 'Less Ice', 'Less Sugar', 'Normal Sugar', 'Tanpa Es'];

export default function CashierPage() {
  const { showToast } = useToast();
  const { settings } = useAuth();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Cart state
  const [cart, setCart] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountPaid, setAmountPaid] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stockCheck, setStockCheck] = useState({ valid: true, insufficientIngredients: [] });

  // Mobile cart drawer
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Variant / Option picker modal
  const [pickingProduct, setPickingProduct] = useState(null);
  const [pickedVariantId, setPickedVariantId] = useState(null);
  const [pickedQty, setPickedQty] = useState(1);
  const [pickedNotes, setPickedNotes] = useState('');

  // Customer picker / add modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [newCustomerMode, setNewCustomerMode] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({ name: '', phone: '' });

  // Completed transaction receipt
  const [completedReceipt, setCompletedReceipt] = useState(null);
  const [receiptSettings, setReceiptSettings] = useState(null);

  const loadPosData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [catRes, prodRes, custRes, setRes] = await Promise.all([
        api.get('/products/categories'),
        api.get('/products?forCashier=true'),
        api.get('/customers'),
        api.get('/settings'),
      ]);
      setCategories(catRes.data.data || []);
      setProducts(prodRes.data.data || []);
      setCustomers(custRes.data.data || []);
      const activePms = (setRes.data.data?.paymentMethods || []).filter((p) => p.isActive);
      setPaymentMethods(activePms);
      if (activePms.length > 0 && !activePms.some((p) => p.code === paymentMethod)) {
        setPaymentMethod(activePms[0].code);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [paymentMethod]);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  // Pre-validate cart ingredient stock in real time
  useEffect(() => {
    if (cart.length === 0) {
      setStockCheck({ valid: true, insufficientIngredients: [] });
      return;
    }
    const timer = setTimeout(() => {
      api
        .post('/transactions/check-stock', {
          items: cart.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        })
        .then((res) => setStockCheck(res.data.data))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [cart]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory === 'all' || p.categoryId === Number(selectedCategory);
      const matchSearch = !searchQuery.trim()
        ? true
        : p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.sku || '').toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // Count total qty of a product currently in cart (for visual overlay badge matching Page 3)
  const productCartCountMap = useMemo(() => {
    const map = {};
    for (const item of cart) {
      map[item.productId] = (map[item.productId] || 0) + item.quantity;
    }
    return map;
  }, [cart]);

  const addItemToCart = ({ product, variant = null, quantity = 1, notes = '' }) => {
    const unitPrice =
      Number(product.sellingPrice) + (variant ? Number(variant.priceAdjustment) : 0);
    const trimmedNotes = notes.trim();
    const cartKey = `${product.id}-${variant?.id || 'base'}-${trimmedNotes.toLowerCase()}`;

    setCart((prev) => {
      const idx = prev.findIndex((item) => item.key === cartKey);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + quantity,
        };
        return updated;
      }
      return [
        ...prev,
        {
          key: cartKey,
          productId: product.id,
          productName: product.name,
          imageUrl: product.imageUrl,
          variantId: variant ? variant.id : null,
          variantName: variant ? variant.name : null,
          unitPrice,
          quantity,
          notes: trimmedNotes,
        },
      ];
    });
  };

  const handleProductCardClick = (product) => {
    if (product.stockStatus === 'OUT_OF_STOCK') {
      showToast(`Stok bahan baku untuk "${product.name}" sedang habis.`, 'error');
      return;
    }

    if (product.variants && product.variants.length > 0) {
      setPickingProduct(product);
      setPickedVariantId(product.variants[0].id);
      setPickedQty(1);
      setPickedNotes('');
    } else {
      addItemToCart({ product, variant: null, quantity: 1, notes: '' });
    }
  };

  const handleConfirmVariantModal = () => {
    if (!pickingProduct) return;
    const chosenVariant =
      pickingProduct.variants.find((v) => v.id === Number(pickedVariantId)) || null;
    addItemToCart({
      product: pickingProduct,
      variant: chosenVariant,
      quantity: pickedQty,
      notes: pickedNotes,
    });
    setPickingProduct(null);
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const removeProductFromTile = (e, productId) => {
    e.stopPropagation();
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const decrementProductFromTile = (e, productId) => {
    e.stopPropagation();
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === productId);
      if (idx === -1) return prev;
      const copy = [...prev];
      if (copy[idx].quantity <= 1) {
        copy.splice(idx, 1);
      } else {
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity - 1 };
      }
      return copy;
    });
  };

  const totalItems = cart.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = cart.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const totalAmount = subtotal;

  const numericPaid =
    paymentMethod === 'QRIS' ? totalAmount : Number(String(amountPaid).replace(/[^0-9]/g, '') || 0);
  const changeAmount = Math.max(0, numericPaid - totalAmount);
  const isPaymentSufficient = paymentMethod === 'QRIS' || numericPaid >= totalAmount;

  const quickCashNominals = useMemo(() => {
    if (totalAmount <= 0) return [10000, 20000, 50000, 100000];
    const set = new Set([
      totalAmount,
      Math.ceil(totalAmount / 10000) * 10000,
      Math.ceil(totalAmount / 20000) * 20000,
      50000,
      100000,
    ]);
    return Array.from(set)
      .filter((v) => v >= totalAmount)
      .sort((a, b) => a - b)
      .slice(0, 4);
  }, [totalAmount]);

  const handleCreateQuickCustomer = async (e) => {
    e.preventDefault();
    if (!newCustomerForm.name.trim()) {
      showToast('Nama pelanggan wajib diisi.', 'error');
      return;
    }
    try {
      const res = await api.post('/customers', newCustomerForm);
      const created = res.data.data;
      setCustomers((prev) => [created, ...prev]);
      setSelectedCustomer(created);
      setNewCustomerForm({ name: '', phone: '' });
      setNewCustomerMode(false);
      setCustomerModalOpen(false);
      showToast(`Pelanggan "${created.name}" dipilih.`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      showToast('Pilih minimal 1 produk ke keranjang.', 'error');
      return;
    }
    if (!stockCheck.valid) {
      showToast('Stok bahan baku tidak mencukupi. Sesuaikan jumlah pesanan.', 'error');
      return;
    }
    if (paymentMethod === 'CASH' && numericPaid < totalAmount) {
      showToast('Jumlah uang tunai yang diterima kurang dari total pembayaran.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/transactions', {
        customerId: selectedCustomer?.id || null,
        paymentMethod,
        amountPaid: numericPaid,
        referenceNote: paymentMethod === 'QRIS' ? referenceNote : null,
        items: cart.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          notes: item.notes,
        })),
      });

      const { transaction, receiptSettings: rSettings } = res.data.data;
      setCompletedReceipt(transaction);
      setReceiptSettings(rSettings || settings);
      setCart([]);
      setAmountPaid('');
      setReferenceNote('');
      setSelectedCustomer(null);
      setMobileCartOpen(false);
      showToast(`Transaksi ${transaction.transactionNumber} berhasil!`);
      loadPosData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && products.length === 0) {
    return <LoadingSkeleton rows={8} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadPosData} />;
  }

  const cartPanelContent = (
    <div className="bg-white rounded-3xl shadow-card border border-stone-100 flex flex-col h-full min-h-0 overflow-hidden">
      {/* Top Customer Card matching PDF Page 3 */}
      <div className="shrink-0 p-3.5 sm:p-4 border-b border-stone-100 space-y-2.5">
        {selectedCustomer ? (
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-rose-50/80 border border-rose-200/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-poci-orange text-white font-bold text-xs flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-stone-800 truncate">
                  {selectedCustomer.name}
                </p>
                <p className="text-[11px] text-stone-500 truncate">
                  {selectedCustomer.phone || 'Pelanggan Terdaftar'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCustomer(null)}
              className="p-1 rounded-full text-stone-400 hover:text-poci-red hover:bg-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCustomerModalOpen(true)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-poci-cream/70 hover:bg-poci-cream border border-stone-200/70 text-xs font-bold text-poci-brown transition"
          >
            <span className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-poci-orange-dark" />
              Pilih Pelanggan (Opsional)
            </span>
            <span className="text-[11px] text-poci-orange-dark">Pilih →</span>
          </button>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-extrabold tracking-wider text-stone-500 uppercase">
            CART PESANAN
          </span>
          <div className="relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-poci-green-soft text-poci-green text-xs font-extrabold">
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{totalItems}</span>
          </div>
        </div>
      </div>

      {/* Cart Items List */}
      <div className="flex-1 min-h-[110px] overflow-y-auto p-3.5 sm:p-4 space-y-2.5 xl:max-h-[340px]">
        {cart.length === 0 ? (
          <div className="py-10 text-center">
            <ShoppingCart className="w-9 h-9 text-stone-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-stone-500">Keranjang masih kosong</p>
            <p className="text-[11px] text-stone-400 mt-0.5">
              Klik produk minuman di katalog untuk menambahkan pesanan
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.key}
              className="p-3 rounded-2xl bg-stone-50/90 border border-stone-100 flex items-start gap-2.5"
            >
              <div className="w-7 h-7 rounded-lg bg-poci-green text-white font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                {item.quantity}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-stone-800 truncate">
                  {item.productName}
                </p>
                {item.variantName && (
                  <p className="text-[11px] font-semibold text-stone-500">{item.variantName}</p>
                )}
                {item.notes && (
                  <p className="text-[10px] text-poci-brown italic mt-0.5">“{item.notes}”</p>
                )}
                <p className="text-xs font-extrabold text-poci-orange-dark mt-1">
                  {formatRupiah(item.unitPrice * item.quantity)}
                  <span className="text-[10px] font-normal text-stone-400 ml-1">
                    ({item.quantity} × {formatRupiah(item.unitPrice)})
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => updateCartQty(item.key, -1)}
                  className="w-7 h-7 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateCartQty(item.key, 1)}
                  className="w-7 h-7 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeCartItem(item.key)}
                  className="w-7 h-7 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-stone-400 hover:text-poci-red hover:border-poci-red/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Real-time Ingredient Stock Warning */}
      {!stockCheck.valid && (
        <div className="mx-4 mb-2 p-3 rounded-2xl bg-poci-red-soft border border-poci-red/25 text-[11px] text-poci-red">
          <p className="font-extrabold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            Bahan baku tidak mencukupi:
          </p>
          <ul className="list-disc list-inside mt-1 space-y-0.5">
            {stockCheck.insufficientIngredients.map((ing) => (
              <li key={ing.ingredientId}>
                {ing.name}: butuh {ing.required} {ing.unit} (sisa {ing.available} {ing.unit})
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Payment Method & Calculation Footer */}
      <div className="shrink-0 p-3.5 sm:p-4 bg-stone-50/70 border-t border-stone-100 space-y-2.5">
        {/* Payment Method Selector */}
        <div>
          <label className="block text-[11px] font-bold text-stone-500 mb-1.5">
            Metode Pembayaran
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(paymentMethods.length > 0
              ? paymentMethods
              : [
                  { code: 'CASH', name: 'Tunai' },
                  { code: 'QRIS', name: 'QRIS' },
                ]
            ).map((pm) => {
              const active = paymentMethod === pm.code;
              return (
                <button
                  key={pm.code}
                  type="button"
                  onClick={() => setPaymentMethod(pm.code)}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-poci-brown text-white border-poci-brown shadow-sm'
                      : 'bg-white text-stone-600 border-stone-200 hover:bg-poci-cream/60'
                  }`}
                >
                  {pm.code === 'CASH' ? (
                    <Banknote className="w-4 h-4" />
                  ) : (
                    <QrCode className="w-4 h-4" />
                  )}
                  {pm.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cash Input or QRIS Manual Note */}
        {paymentMethod === 'CASH' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-stone-600">Uang Diterima (Rp)</label>
              {totalAmount > 0 && !isPaymentSufficient && amountPaid !== '' && (
                <span className="text-[10px] font-bold text-poci-red">Pembayaran kurang</span>
              )}
            </div>
            <input
              type="number"
              min="0"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              placeholder="Masukkan nominal uang tunai..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-sm font-bold text-stone-800 focus:outline-none focus:border-poci-orange"
            />
            {totalAmount > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {quickCashNominals.map((nom) => (
                  <button
                    key={nom}
                    type="button"
                    onClick={() => setAmountPaid(String(nom))}
                    className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 hover:border-poci-orange text-[11px] font-bold text-stone-700 transition"
                  >
                    {nom === totalAmount ? 'Uang Pas' : formatRupiah(nom)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-200/70 space-y-2">
            <p className="text-[11px] font-bold text-sky-900 flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              Pembayaran QRIS (Pencatatan Manual)
            </p>
            <input
              type="text"
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder="Catatan/No. Referensi QRIS (opsional)..."
              className="w-full px-3 py-1.5 rounded-xl border border-sky-200 bg-white text-xs focus:outline-none"
            />
          </div>
        )}

        {/* Totals */}
        <div className="pt-2 border-t border-stone-200/80 space-y-1 text-xs">
          <div className="flex justify-between text-stone-500">
            <span>Subtotal ({totalItems} item)</span>
            <span className="font-semibold text-stone-700">{formatRupiah(subtotal)}</span>
          </div>
          {paymentMethod === 'CASH' && totalAmount > 0 && (
            <div className="flex justify-between text-stone-600">
              <span>Kembalian</span>
              <span className="font-bold text-poci-green">{formatRupiah(changeAmount)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-1">
            <span className="text-sm font-extrabold text-stone-800">Total</span>
            <span className="text-xl font-extrabold text-stone-900">
              {formatRupiah(totalAmount)}
            </span>
          </div>
        </div>

        {/* Orange Checkout Button matching PDF Page 3 */}
        <button
          type="button"
          disabled={
            submitting ||
            cart.length === 0 ||
            !stockCheck.valid ||
            (paymentMethod === 'CASH' && numericPaid < totalAmount)
          }
          onClick={handleCheckout}
          className="w-full py-3.5 rounded-2xl bg-poci-orange hover:bg-poci-orange-dark text-white font-extrabold text-sm shadow-md shadow-poci-orange/25 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? 'Memproses Transaksi...' : 'Checkout & Cetak Struk'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Category Pills & Search Bar matching PDF Page 3 */}
      <div className="bg-white rounded-2xl p-3.5 shadow-card border border-stone-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition ${
              selectedCategory === 'all'
                ? 'bg-poci-orange text-white shadow-sm'
                : 'bg-poci-cream/80 text-stone-600 hover:bg-poci-cream-dark'
            }`}
          >
            Semua
          </button>
          {categories
            .filter((c) => c.isActive)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(String(cat.id))}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  selectedCategory === String(cat.id)
                    ? 'bg-poci-orange text-white shadow-sm'
                    : 'bg-poci-cream/80 text-stone-600 hover:bg-poci-cream-dark'
                }`}
              >
                {cat.name}
              </button>
            ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu minuman..."
            className="w-full pl-9 pr-4 py-2 rounded-full bg-poci-cream/60 border border-stone-200/80 text-xs font-medium focus:outline-none focus:border-poci-orange focus:bg-white transition"
          />
        </div>
      </div>

      {/* Main Split Grid: Beverage Tiles on Left, Cart on Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8">
          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 shadow-card">
              <EmptyState
                icon={CupSoda}
                title="Produk tidak ditemukan"
                description="Coba pilih kategori lain atau ubah kata kunci pencarian."
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredProducts.map((product) => {
                const inCartQty = productCartCountMap[product.id] || 0;
                const isOut = product.stockStatus === 'OUT_OF_STOCK';

                return (
                  <div
                    key={product.id}
                    onClick={() => handleProductCardClick(product)}
                    className={`group relative rounded-2xl overflow-hidden bg-white shadow-card border transition-all cursor-pointer select-none ${
                      isOut
                        ? 'opacity-60 grayscale cursor-not-allowed border-stone-200'
                        : inCartQty > 0
                        ? 'ring-2 ring-poci-green border-poci-green shadow-md'
                        : 'border-stone-100 hover:-translate-y-0.5 hover:shadow-md'
                    }`}
                  >
                    {/* Visual Beverage Tile Header matching Pufferpos Page 3 */}
                    <div className="relative aspect-square w-full bg-gradient-to-br from-poci-orange/20 to-poci-brown/20 overflow-hidden">
                      {product.imageUrl ? (
                        <img
                          src={resolveAssetUrl(product.imageUrl)}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-poci-brown text-white">
                          <CupSoda className="w-12 h-12 opacity-60" />
                        </div>
                      )}

                      {/* Dark gradient overlay for crisp uppercase title matching PDF Page 3 */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-3">
                        <h4 className="text-white font-extrabold text-xs sm:text-sm uppercase tracking-wide leading-tight drop-shadow">
                          {product.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-amber-300 font-extrabold text-xs">
                            {formatRupiah(product.sellingPrice)}
                          </span>
                          {product.maxProducible !== null && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                isOut
                                  ? 'bg-poci-red text-white'
                                  : product.maxProducible <= 10
                                  ? 'bg-amber-500/90 text-white'
                                  : 'bg-black/45 text-white/90'
                              }`}
                            >
                              {isOut ? 'Habis' : `${product.maxProducible} cup`}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Top Cart Overlay Badges matching [2] (-) (x) in PDF Page 3 */}
                      {inCartQty > 0 && (
                        <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between">
                          <span className="w-7 h-7 rounded-full bg-white text-stone-900 font-extrabold text-xs flex items-center justify-center shadow">
                            {inCartQty}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => decrementProductFromTile(e, product.id)}
                              className="w-7 h-7 rounded-full bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center shadow"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => removeProductFromTile(e, product.id)}
                              className="w-7 h-7 rounded-full bg-sky-600 hover:bg-poci-red text-white flex items-center justify-center shadow"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Sticky Cart Panel */}
        <div className="hidden xl:block xl:col-span-4 sticky top-20">{cartPanelContent}</div>
      </div>

      {/* Mobile / Tablet Sticky Cart Trigger (stays inside <main>, never overlaps sidebar) */}
      <div className="xl:hidden sticky bottom-3 z-30 pt-2">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="w-full py-3.5 px-5 rounded-2xl bg-poci-brown hover:bg-poci-brown-dark text-white shadow-elevated flex items-center justify-between font-extrabold text-sm transition"
        >
          <span className="flex items-center gap-2.5">
            <ShoppingCart className="w-5 h-5 text-poci-orange" />
            Keranjang ({totalItems} item)
          </span>
          <span>{formatRupiah(totalAmount)} →</span>
        </button>
      </div>

      {/* Mobile / Tablet Cart Slide-over Modal */}
      {mobileCartOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileCartOpen(false);
          }}
          className="xl:hidden fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-[1px] flex justify-end"
        >
          <div className="w-full max-w-md bg-poci-cream h-full p-3 flex flex-col min-h-0">
            <div className="shrink-0 flex items-center justify-between px-2 pb-2">
              <span className="font-extrabold text-sm text-poci-brown">Detail Pesanan</span>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                aria-label="Tutup keranjang"
                className="p-1.5 rounded-full bg-white text-stone-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{cartPanelContent}</div>
          </div>
        </div>
      )}

      {/* Variant & Notes Picker Modal */}
      <Modal
        open={Boolean(pickingProduct)}
        onClose={() => setPickingProduct(null)}
        title={pickingProduct?.name || 'Pilih Varian'}
        subtitle="Pilih ukuran varian, jumlah cup, dan catatan pesanan"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPickingProduct(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirmVariantModal}
              className="px-5 py-2.5 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-extrabold shadow-sm"
            >
              + Tambah ke Keranjang
            </button>
          </>
        }
      >
        {pickingProduct && (
          <div className="space-y-4">
            {pickingProduct.variants?.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">Pilih Varian</label>
                <div className="grid grid-cols-1 gap-2">
                  {pickingProduct.variants.map((v) => {
                    const selected = Number(pickedVariantId) === v.id;
                    const price =
                      Number(pickingProduct.sellingPrice) + Number(v.priceAdjustment);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setPickedVariantId(v.id)}
                        className={`flex items-center justify-between p-3 rounded-2xl border text-left transition ${
                          selected
                            ? 'border-poci-orange bg-poci-orange-soft/60 text-stone-900'
                            : 'border-stone-200 hover:bg-stone-50 text-stone-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                              selected
                                ? 'bg-poci-orange border-poci-orange text-white'
                                : 'border-stone-300'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                          </div>
                          <span className="text-xs font-bold">{v.name}</span>
                        </div>
                        <span className="text-xs font-extrabold text-poci-brown">
                          {formatRupiah(price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-2">Jumlah Cup</label>
              <div className="inline-flex items-center gap-3 bg-poci-cream px-3 py-1.5 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setPickedQty((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-xl bg-white shadow-sm flex items-center justify-center font-bold"
                >
                  -
                </button>
                <span className="text-sm font-extrabold w-8 text-center">{pickedQty}</span>
                <button
                  type="button"
                  onClick={() => setPickedQty((q) => q + 1)}
                  className="w-8 h-8 rounded-xl bg-white shadow-sm flex items-center justify-center font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-poci-orange" />
                Catatan Pesanan (Opsional)
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {QUICK_NOTES.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setPickedNotes((prev) =>
                        prev.includes(chip) ? prev : prev ? `${prev}, ${chip}` : chip
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-poci-cream text-[11px] font-semibold text-stone-700"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={pickedNotes}
                onChange={(e) => setPickedNotes(e.target.value)}
                placeholder="Contoh: Less Ice, Gula terpisah..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-poci-orange"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Customer Picker Modal */}
      <Modal
        open={customerModalOpen}
        onClose={() => {
          setCustomerModalOpen(false);
          setNewCustomerMode(false);
        }}
        title="Pilih Pelanggan"
        subtitle="Hubungkan transaksi ke data pelanggan (opsional)"
        maxWidth="max-w-md"
      >
        {newCustomerMode ? (
          <form onSubmit={handleCreateQuickCustomer} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Nama Pelanggan *
              </label>
              <input
                type="text"
                required
                value={newCustomerForm.name}
                onChange={(e) =>
                  setNewCustomerForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="Nama lengkap pelanggan"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Nomor Telepon</label>
              <input
                type="text"
                value={newCustomerForm.phone}
                onChange={(e) =>
                  setNewCustomerForm((f) => ({ ...f, phone: e.target.value }))
                }
                placeholder="0812xxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewCustomerMode(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-poci-brown text-white text-xs font-bold"
              >
                Simpan & Pilih
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Cari nama atau nomor HP..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-poci-orange"
              />
              <button
                type="button"
                onClick={() => setNewCustomerMode(true)}
                className="px-3 py-2 rounded-xl bg-poci-orange text-white text-xs font-bold shrink-0"
              >
                + Baru
              </button>
            </div>
            <div className="divide-y divide-stone-100 max-h-60 overflow-y-auto">
              {customers
                .filter((c) =>
                  customerSearch.trim()
                    ? c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
                      (c.phone || '').includes(customerSearch)
                    : true
                )
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(c);
                      setCustomerModalOpen(false);
                    }}
                    className="w-full py-2.5 px-2 flex items-center justify-between hover:bg-poci-cream/60 rounded-xl text-left transition"
                  >
                    <div>
                      <p className="text-xs font-bold text-stone-800">{c.name}</p>
                      <p className="text-[11px] text-stone-400">{c.phone || '-'}</p>
                    </div>
                    <span className="text-[11px] font-bold text-poci-orange-dark">Pilih</span>
                  </button>
                ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Receipt Print Modal upon completion */}
      <ReceiptModal
        open={Boolean(completedReceipt)}
        onClose={() => setCompletedReceipt(null)}
        transaction={completedReceipt}
        settings={receiptSettings || settings}
      />
    </div>
  );
}
