import React, { useState, useEffect, useCallback } from 'react';
import { UploadCloud, CupSoda, Save } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { resolveAssetUrl } from '../../utils/formatters';
import { LoadingSkeleton, ErrorState } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export default function SettingsPage() {
  const { user, setSettings: setGlobalSettings, updateLocalUser } = useAuth();
  const { showToast } = useToast();

  const isOwner = user?.role === 'OWNER';
  const [activeTab, setActiveTab] = useState(isOwner ? 'company' : 'account');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [logoFile, setLogoFile] = useState(null);
  const [bizForm, setBizForm] = useState({
    businessName: '',
    tagline: '',
    logoUrl: '',
    outletName: '',
    address: '',
    phone: '',
    email: '',
    receiptHeader: '',
    receiptFooter: '',
    showLogoOnReceipt: true,
    showCustomerOnReceipt: true,
    defaultMinStockAlert: 10,
    enableLowStockBlock: true,
  });

  const [paymentMethods, setPaymentMethods] = useState([]);

  // Own profile & password form
  const [accountForm, setAccountForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phone || '',
    currentPassword: '',
    newPassword: '',
  });
  const [savingAccount, setSavingAccount] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/settings');
      const { setting, paymentMethods: pms } = res.data.data;
      if (setting) {
        setBizForm({
          businessName: setting.businessName || '',
          tagline: setting.tagline || '',
          logoUrl: setting.logoUrl || '',
          outletName: setting.outletName || '',
          address: setting.address || '',
          phone: setting.phone || '',
          email: setting.email || '',
          receiptHeader: setting.receiptHeader || '',
          receiptFooter: setting.receiptFooter || '',
          showLogoOnReceipt: setting.showLogoOnReceipt !== false,
          showCustomerOnReceipt: setting.showCustomerOnReceipt !== false,
          defaultMinStockAlert: setting.defaultMinStockAlert ?? 10,
          enableLowStockBlock: setting.enableLowStockBlock !== false,
        });
      }
      setPaymentMethods(pms || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveSystemSettings = async (e) => {
    e.preventDefault();
    if (!isOwner) return;

    setSaving(true);
    try {
      const formData = new FormData();
      Object.entries(bizForm).forEach(([k, v]) => {
        if (v !== null && v !== undefined) {
          formData.append(k, String(v));
        }
      });
      formData.append('paymentMethods', JSON.stringify(paymentMethods));
      if (logoFile) {
        formData.append('logo', logoFile);
      }

      const res = await api.put('/settings', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const updatedSetting = res.data.data.setting;
      setGlobalSettings(updatedSetting);
      setLogoFile(null);
      showToast('Pengaturan sistem berhasil disimpan!');
      loadSettings();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMyAccount = async (e) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const res = await api.put('/auth/profile', accountForm);
      updateLocalUser(res.data.data);
      setAccountForm((f) => ({ ...f, currentPassword: '', newPassword: '' }));
      showToast('Profil & pengaturan akun Anda berhasil diperbarui.');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={7} />;
  if (error) return <ErrorState message={error} onRetry={loadSettings} />;

  const tabs = [
    ...(isOwner
      ? [
          { id: 'company', label: 'Profil Usaha & Outlet' },
          { id: 'receipt', label: 'Pengaturan Struk' },
          { id: 'payments', label: 'Metode Pembayaran' },
          { id: 'stock', label: 'Batas Minimum Stok' },
        ]
      : []),
    { id: 'account', label: 'Akun & Password Saya' },
  ];

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-card border border-stone-100 space-y-6">
      <div>
        <h3 className="text-2xl font-extrabold text-stone-900">Settings</h3>
        <p className="text-xs text-stone-500 mt-0.5">
          Pengaturan profil usaha Es Teh Poci, kustomisasi struk, pembayaran, dan keamanan akun
        </p>
      </div>

      {/* Horizontal Segmented Tabs matching PDF Page 7 Bottom */}
      <div className="flex flex-wrap items-center gap-1 border border-stone-200 rounded-xl p-1 bg-stone-50/70 w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === t.id
                ? 'bg-white text-stone-900 shadow-sm border border-stone-200/70'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab !== 'account' ? (
        <form onSubmit={handleSaveSystemSettings} className="space-y-6 text-xs">
          {/* Section Header with Cancel & Save buttons matching PDF Page 7 Bottom */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
            <div>
              <h4 className="text-base font-extrabold text-stone-900">
                {activeTab === 'company' && 'Company & Outlet Profile'}
                {activeTab === 'receipt' && 'Konfigurasi Tampilan Struk Transaksi'}
                {activeTab === 'payments' && 'Metode Pembayaran Kasir'}
                {activeTab === 'stock' && 'Aturan Peringatan Stok Minimum'}
              </h4>
              <p className="text-xs text-stone-500">
                Perbarui informasi operasional usaha Es Teh Poci Anda di sini.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={loadSettings}
                className="px-4 py-2 rounded-xl border border-stone-200 font-bold text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-poci-brown hover:bg-poci-brown-dark text-white font-extrabold shadow-sm"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Menyimpan...' : 'Save'}
              </button>
            </div>
          </div>

          {activeTab === 'company' && (
            <div className="divide-y divide-stone-100">
              <div className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4">
                  <p className="font-bold text-stone-800">Profil Usaha</p>
                  <p className="text-stone-400 mt-0.5">
                    Ditampilkan pada sidebar aplikasi dan kepala laporan.
                  </p>
                </div>
                <div className="md:col-span-8 space-y-3 max-w-xl">
                  <div>
                    <label className="block font-bold text-stone-600 mb-1">Nama Usaha</label>
                    <input
                      type="text"
                      required
                      value={bizForm.businessName}
                      onChange={(e) =>
                        setBizForm((f) => ({ ...f, businessName: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-600 mb-1">Nama Outlet</label>
                    <input
                      type="text"
                      required
                      value={bizForm.outletName}
                      onChange={(e) =>
                        setBizForm((f) => ({ ...f, outletName: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                    />
                  </div>
                </div>
              </div>

              <div className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4">
                  <p className="font-bold text-stone-800">Tagline & Kontak Outlet</p>
                  <p className="text-stone-400 mt-0.5">
                    Alamat dan nomor telepon resmi satu outlet Es Teh Poci.
                  </p>
                </div>
                <div className="md:col-span-8 space-y-3 max-w-xl">
                  <div>
                    <label className="block font-bold text-stone-600 mb-1">Tagline</label>
                    <input
                      type="text"
                      value={bizForm.tagline}
                      onChange={(e) => setBizForm((f) => ({ ...f, tagline: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-stone-600 mb-1">Nomor Telepon</label>
                      <input
                        type="text"
                        value={bizForm.phone}
                        onChange={(e) => setBizForm((f) => ({ ...f, phone: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-stone-600 mb-1">Email Outlet</label>
                      <input
                        type="email"
                        value={bizForm.email}
                        onChange={(e) => setBizForm((f) => ({ ...f, email: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-stone-600 mb-1">Alamat Lengkap</label>
                    <textarea
                      rows={2}
                      value={bizForm.address}
                      onChange={(e) => setBizForm((f) => ({ ...f, address: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200"
                    />
                  </div>
                </div>
              </div>

              {/* Company Logo Upload Row matching PDF Page 7 Bottom */}
              <div className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4">
                  <p className="font-bold text-stone-800">Logo Usaha</p>
                  <p className="text-stone-400 mt-0.5">
                    Unggah logo usaha Anda untuk ditampilkan di aplikasi dan struk.
                  </p>
                </div>
                <div className="md:col-span-8 flex flex-col sm:flex-row items-start gap-4 max-w-xl">
                  <div className="w-16 h-16 rounded-2xl bg-poci-cream border border-stone-200 flex items-center justify-center shrink-0 overflow-hidden">
                    {bizForm.logoUrl ? (
                      <img
                        src={resolveAssetUrl(bizForm.logoUrl)}
                        alt="Logo"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <CupSoda className="w-7 h-7 text-poci-brown" />
                    )}
                  </div>
                  <label className="flex-1 w-full border-2 border-dashed border-stone-200 hover:border-poci-orange rounded-2xl p-5 text-center cursor-pointer transition bg-stone-50/40">
                    <UploadCloud className="w-6 h-6 text-poci-orange mx-auto mb-1.5" />
                    <p className="font-bold text-poci-brown">
                      Klik untuk mengunggah logo baru
                    </p>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      SVG, PNG, JPG atau WEBP (maks. 4 MB)
                    </p>
                    {logoFile && (
                      <p className="text-poci-green font-bold mt-1.5">
                        Dipilih: {logoFile.name}
                      </p>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        if (e.target.files?.[0]) setLogoFile(e.target.files[0]);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'receipt' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Header Struk</label>
                  <textarea
                    rows={2}
                    value={bizForm.receiptHeader}
                    onChange={(e) =>
                      setBizForm((f) => ({ ...f, receiptHeader: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Catatan Kaki / Footer Struk
                  </label>
                  <textarea
                    rows={3}
                    value={bizForm.receiptFooter}
                    onChange={(e) =>
                      setBizForm((f) => ({ ...f, receiptFooter: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                  />
                </div>
                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2.5 font-bold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bizForm.showLogoOnReceipt}
                      onChange={(e) =>
                        setBizForm((f) => ({ ...f, showLogoOnReceipt: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#693D2A]"
                    />
                    Tampilkan Logo Usaha pada cetakan struk
                  </label>
                  <label className="flex items-center gap-2.5 font-bold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bizForm.showCustomerOnReceipt}
                      onChange={(e) =>
                        setBizForm((f) => ({ ...f, showCustomerOnReceipt: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#693D2A]"
                    />
                    Tampilkan Nama Pelanggan pada struk
                  </label>
                </div>
              </div>

              {/* Mini Live Receipt Preview */}
              <div className="lg:col-span-5 bg-stone-50 rounded-2xl p-4 border border-dashed border-stone-300 font-mono text-[11px]">
                <p className="text-center font-sans text-[10px] font-bold text-stone-400 uppercase mb-2">
                  Pratinjau Struk
                </p>
                <div className="bg-white p-4 rounded-xl shadow-sm space-y-2">
                  <div className="text-center border-b border-dashed pb-2">
                    <p className="font-bold whitespace-pre-line">
                      {bizForm.receiptHeader || bizForm.businessName}
                    </p>
                    <p className="text-[10px] text-stone-500">{bizForm.address}</p>
                  </div>
                  <div className="flex justify-between">
                    <span>2x Es Teh Poci Original</span>
                    <span>Rp 10.000</span>
                  </div>
                  <div className="border-t border-dashed pt-2 flex justify-between font-bold">
                    <span>TOTAL</span>
                    <span>Rp 10.000</span>
                  </div>
                  <p className="text-center text-[10px] text-stone-500 pt-2 border-t border-dashed whitespace-pre-line">
                    {bizForm.receiptFooter}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="space-y-3 max-w-xl pt-2">
              {paymentMethods.map((pm, idx) => (
                <div
                  key={pm.code}
                  className="p-4 rounded-2xl border border-stone-200 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-extrabold text-sm text-stone-800">
                      {pm.name} ({pm.code})
                    </p>
                    <p className="text-xs text-stone-500">{pm.description}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 font-bold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pm.isActive}
                      onChange={(e) => {
                        const next = [...paymentMethods];
                        next[idx] = { ...next[idx], isActive: e.target.checked };
                        setPaymentMethods(next);
                      }}
                      className="w-4 h-4 accent-[#39845C]"
                    />
                    Aktif
                  </label>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'stock' && (
            <div className="space-y-4 max-w-xl pt-2">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Ambang Peringatan Stok Minimum Default
                </label>
                <input
                  type="number"
                  min="0"
                  value={bizForm.defaultMinStockAlert}
                  onChange={(e) =>
                    setBizForm((f) => ({ ...f, defaultMinStockAlert: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Nilai acuan default saat mendaftarkan bahan baku baru.
                </p>
              </div>
              <label className="flex items-center gap-2.5 font-bold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bizForm.enableLowStockBlock}
                  onChange={(e) =>
                    setBizForm((f) => ({ ...f, enableLowStockBlock: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#693D2A]"
                />
                Cegah penyelesaian transaksi kasir otomatis jika stok bahan baku resep tidak cukup
              </label>
            </div>
          )}
        </form>
      ) : (
        /* Own Account & Password Tab (All Roles) */
        <form onSubmit={handleSaveMyAccount} className="space-y-5 max-w-xl text-xs">
          <div className="pb-3 border-b border-stone-100">
            <h4 className="text-base font-extrabold text-stone-900">Pengaturan Akun Pengguna</h4>
            <p className="text-stone-500">
              Anda masuk sebagai <strong>{user?.fullName}</strong> ({user?.roleDisplayName})
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-stone-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={accountForm.fullName}
                onChange={(e) => setAccountForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-700 mb-1">Nomor Telepon</label>
              <input
                type="text"
                value={accountForm.phone}
                onChange={(e) => setAccountForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-stone-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={accountForm.email}
              onChange={(e) => setAccountForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>

          <div className="p-4 rounded-2xl bg-poci-cream/50 border border-stone-200/70 space-y-3">
            <p className="font-extrabold text-stone-800">Ganti Password (Opsional)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-600 mb-1">Password Saat Ini</label>
                <input
                  type="password"
                  value={accountForm.currentPassword}
                  onChange={(e) =>
                    setAccountForm((f) => ({ ...f, currentPassword: e.target.value }))
                  }
                  placeholder="Isi jika ingin ganti password"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Password Baru</label>
                <input
                  type="password"
                  minLength={6}
                  value={accountForm.newPassword}
                  onChange={(e) =>
                    setAccountForm((f) => ({ ...f, newPassword: e.target.value }))
                  }
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingAccount}
            className="px-6 py-2.5 rounded-xl bg-poci-brown hover:bg-poci-brown-dark text-white font-extrabold shadow-sm"
          >
            {savingAccount ? 'Menyimpan...' : 'Simpan Profil & Password'}
          </button>
        </form>
      )}
    </div>
  );
}
