import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Power,
  KeyRound,
  Activity,
  Users,
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { formatDate, getInitials } from '../../utils/formatters';
import {
  StatusBadge,
  Modal,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
} from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';

const ROLE_BADGE_MAP = {
  OWNER: 'danger',
  ADMIN: 'info',
  KASIR: 'orange',
  PENGELOLA_STOK: 'success',
};

const AVATAR_TONES = [
  'bg-indigo-600',
  'bg-poci-brown',
  'bg-poci-orange',
  'bg-poci-green',
  'bg-rose-600',
];

export default function EmployeesPage() {
  const { showToast } = useToast();
  const { user: currentUser } = useAuth();

  const [tab, setTab] = useState('users'); // users | logs
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Create / Edit User Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    roleId: '',
    password: '',
    isActive: true,
  });

  // Reset Password Modal
  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const isOwner = currentUser?.role === 'OWNER';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [
        api.get('/users', { params: { search, role: roleFilter } }),
        api.get('/users/roles'),
      ];
      if (isOwner) {
        requests.push(api.get('/users/activity-logs', { params: { limit: 80 } }));
      }
      const [uRes, rRes, lRes] = await Promise.all(requests);
      setUsers(uRes.data.data || []);
      setRoles(rRes.data.data || []);
      setLogs(lRes?.data?.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, isOwner]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingUser(null);
    const defaultRole = roles.find((r) => r.name === 'KASIR') || roles[0];
    setForm({
      fullName: '',
      username: '',
      email: '',
      phone: '',
      roleId: defaultRole?.id || '',
      password: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setForm({
      fullName: u.fullName,
      username: u.username,
      email: u.email,
      phone: u.phone || '',
      roleId: u.roleId,
      password: '',
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingUser) {
        const payload = {
          fullName: form.fullName,
          username: form.username,
          email: form.email,
          phone: form.phone,
          roleId: Number(form.roleId),
          isActive: form.isActive,
          ...(form.password ? { password: form.password } : {}),
        };
        await api.put(`/users/${editingUser.id}`, payload);
        showToast('Data akun karyawan berhasil diperbarui.');
      } else {
        await api.post('/users', {
          ...form,
          roleId: Number(form.roleId),
        });
        showToast('Akun karyawan baru berhasil dibuat.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u) => {
    if (u.id === currentUser?.id) {
      showToast('Anda tidak dapat menonaktifkan akun yang sedang digunakan.', 'error');
      return;
    }
    try {
      await api.put(`/users/${u.id}`, { isActive: !u.isActive });
      showToast(
        `Akun ${u.fullName} telah ${!u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetUser) return;
    if (newPassword.length < 6) {
      showToast('Password baru minimal 6 karakter.', 'error');
      return;
    }
    try {
      await api.put(`/users/${resetUser.id}`, { password: newPassword });
      showToast(`Password akun ${resetUser.fullName} berhasil diatur ulang.`);
      setResetUser(null);
      setNewPassword('');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading && users.length === 0) return <LoadingSkeleton rows={7} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-5">
      {/* Main Container matching PDF Page 6 Bottom (User Management) */}
      <div className="bg-white rounded-3xl p-6 shadow-card border border-stone-100 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold text-stone-900">User Management</h3>
            <p className="text-xs text-stone-500">
              Kelola akun karyawan, role pengguna, hak akses, dan pemantauan aktivitas
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                tab === 'users'
                  ? 'bg-poci-brown text-white'
                  : 'bg-poci-cream text-stone-600 hover:bg-poci-cream-dark'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Daftar Akun ({users.length})
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setTab('logs')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                  tab === 'logs'
                    ? 'bg-poci-brown text-white'
                    : 'bg-poci-cream text-stone-600 hover:bg-poci-cream-dark'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                Aktivitas Pengguna
              </button>
            )}
          </div>
        </div>

        {tab === 'users' ? (
          <>
            {/* Search & Add User Toolbar matching PDF Page 6 Bottom */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-stone-100">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama, username, atau email..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50/70 text-xs focus:outline-none focus:bg-white focus:border-poci-orange"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white"
                >
                  <option value="all">Semua Role</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-extrabold shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                Add User
              </button>
            </div>

            {/* Users Table matching PDF Page 6 Bottom */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3.5 pr-3">USER</th>
                    <th className="py-3.5 px-3">ROLE</th>
                    <th className="py-3.5 px-3">STATUS</th>
                    <th className="py-3.5 px-3">LAST LOGIN</th>
                    <th className="py-3.5 pl-3 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {users.map((u, idx) => (
                    <tr key={u.id} className="hover:bg-poci-cream/35 transition">
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full text-white font-extrabold text-xs flex items-center justify-center shrink-0 ${
                              AVATAR_TONES[idx % AVATAR_TONES.length]
                            }`}
                          >
                            {getInitials(u.fullName)}
                          </div>
                          <div>
                            <p className="font-extrabold text-stone-800">{u.fullName}</p>
                            <p className="text-[11px] text-stone-400">
                              {u.email} • @{u.username}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusBadge variant={ROLE_BADGE_MAP[u.role] || 'neutral'}>
                          {u.roleDisplayName}
                        </StatusBadge>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 font-bold ${
                            u.isActive ? 'text-poci-green' : 'text-stone-400'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              u.isActive ? 'bg-poci-green' : 'bg-stone-300'
                            }`}
                          />
                          {u.isActive ? 'active' : 'inactive'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-stone-600">
                        {u.lastLoginAt ? formatDate(u.lastLoginAt, true) : 'Belum pernah'}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        {!isOwner && u.role === 'OWNER' ? (
                          <StatusBadge variant="neutral">Dilindungi</StatusBadge>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Edit Pengguna"
                              onClick={() => openEdit(u)}
                              className="p-2 rounded-lg text-stone-500 hover:text-poci-brown hover:bg-stone-100"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Reset Password"
                              onClick={() => {
                                setResetUser(u);
                                setNewPassword('');
                              }}
                              className="p-2 rounded-lg text-stone-500 hover:text-poci-orange-dark hover:bg-poci-orange-soft"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title={u.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                              onClick={() => handleToggleActive(u)}
                              className={`p-2 rounded-lg transition ${
                                u.isActive
                                  ? 'text-stone-400 hover:text-poci-red hover:bg-poci-red-soft'
                                  : 'text-poci-green hover:bg-poci-green-soft'
                              }`}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          /* Activity Logs View (PRD 3.10) */
          <div className="overflow-x-auto pt-2 border-t border-stone-100">
            {logs.length === 0 ? (
              <EmptyState title="Belum ada log aktivitas" />
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-[11px] font-bold text-stone-400 uppercase">
                    <th className="py-3 pr-3">Waktu</th>
                    <th className="py-3 px-3">Pengguna</th>
                    <th className="py-3 px-3">Modul</th>
                    <th className="py-3 pl-3">Keterangan Aktivitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-poci-cream/30">
                      <td className="py-3 pr-3 text-stone-500 whitespace-nowrap">
                        {formatDate(log.createdAt, true)}
                      </td>
                      <td className="py-3 px-3 font-bold text-stone-800">
                        {log.user?.fullName || 'Sistem'}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge variant="brown">{log.module}</StatusBadge>
                      </td>
                      <td className="py-3 pl-3 text-stone-600">{log.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Edit Akun — ${editingUser.fullName}` : 'Tambah Akun Karyawan Baru'}
        subtitle="Pendaftaran publik tidak tersedia. Akun dibuat oleh Owner atau Admin."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Nama Lengkap Karyawan *</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="Contoh: Rina Amelia"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-stone-700 mb-1">Username *</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                placeholder="kasir3"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
              />
            </div>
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
          </div>
          <div>
            <label className="block font-bold text-stone-700 mb-1">Email *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="karyawan@pocipos.id"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <div>
            <label className="block font-bold text-stone-700 mb-1">Role / Hak Akses *</label>
            <select
              required
              value={form.roleId}
              onChange={(e) => setForm((f) => ({ ...f, roleId: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white font-semibold"
            >
              {roles
                .filter((r) => currentUser?.role === 'OWNER' || r.name !== 'OWNER')
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.displayName} — {r.description?.slice(0, 42)}...
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-stone-700 mb-1">
              {editingUser ? 'Password Baru (Kosongkan jika tidak diganti)' : 'Password Awal *'}
            </label>
            <input
              type="password"
              required={!editingUser}
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Minimal 6 karakter"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <label className="inline-flex items-center gap-2 font-bold text-stone-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="w-4 h-4 accent-[#39845C]"
            />
            Status Akun Aktif
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-poci-brown text-white font-extrabold"
            >
              {saving ? 'Menyimpan...' : 'Simpan Akun'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetUser)}
        onClose={() => setResetUser(null)}
        title={`Reset Password — ${resetUser?.fullName || ''}`}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Password Baru *</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetUser(null)}
              className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-poci-orange text-white font-extrabold"
            >
              Simpan Password
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
