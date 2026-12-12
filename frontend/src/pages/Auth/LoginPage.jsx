import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, CupSoda, Sparkles } from 'lucide-react';
import { useAuth, getDefaultRouteForRole } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { extractErrorMessage } from '../../services/api';

const SHOW_DEMO_ACCOUNTS =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';

const DEMO_ACCOUNTS = [
  { label: 'Owner', id: 'owner@pocipos.id', pass: 'password123' },
  { label: 'Admin', id: 'admin@pocipos.id', pass: 'password123' },
  { label: 'Kasir', id: 'kasir@pocipos.id', pass: 'password123' },
  { label: 'Pengelola Stok', id: 'stok@pocipos.id', pass: 'password123' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showResetHint, setShowResetHint] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!identifier.trim() || !password) {
      setErrorMsg('Silakan masukkan username/email dan password Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login(identifier.trim(), password, rememberMe);
      showToast(`Selamat datang kembali, ${loggedUser.fullName}!`, 'success');
      navigate(getDefaultRouteForRole(loggedUser.role), { replace: true });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Gagal melakukan autentikasi. Periksa kredensial Anda.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 sm:p-8 overflow-hidden bg-[#FDFBF7]">
      {/* Asymmetric Orange Backdrop Block matching PDF Page 1 */}
      <div className="absolute top-0 left-0 bottom-0 w-full md:w-[58%] bg-poci-orange overflow-hidden pointer-events-none">
        <svg
          className="absolute -top-6 left-1/4 w-72 h-48 text-amber-100/40"
          viewBox="0 0 300 200"
          fill="none"
          aria-hidden="true"
        >
          <ellipse cx="90" cy="60" rx="28" ry="18" stroke="currentColor" strokeWidth="2" transform="rotate(-25 90 60)" />
          <path d="M66 72 Q90 55 114 48" stroke="currentColor" strokeWidth="1.8" />
          <ellipse cx="155" cy="45" rx="30" ry="19" stroke="currentColor" strokeWidth="2" transform="rotate(15 155 45)" />
          <path d="M128 40 Q155 48 182 50" stroke="currentColor" strokeWidth="1.8" />
          <ellipse cx="130" cy="95" rx="26" ry="17" stroke="currentColor" strokeWidth="2" transform="rotate(-10 130 95)" />
          <ellipse cx="195" cy="88" rx="28" ry="18" stroke="currentColor" strokeWidth="2" transform="rotate(28 195 88)" />
        </svg>

        <svg
          className="absolute -bottom-8 -left-8 w-80 h-64 text-amber-100/35"
          viewBox="0 0 320 260"
          fill="none"
          aria-hidden="true"
        >
          <path d="M10 240 Q140 200 260 110" stroke="currentColor" strokeWidth="2.2" />
          <ellipse cx="60" cy="185" rx="24" ry="15" stroke="currentColor" strokeWidth="2" transform="rotate(-35 60 185)" />
          <ellipse cx="95" cy="215" rx="22" ry="14" stroke="currentColor" strokeWidth="2" transform="rotate(18 95 215)" />
        </svg>
      </div>

      {/* Top-Right Botanical Line Art on Light Right Side */}
      <svg
        className="hidden md:block absolute -top-4 right-12 w-56 h-44 text-poci-brown/20 pointer-events-none"
        viewBox="0 0 240 180"
        fill="none"
        aria-hidden="true"
      >
        <path d="M40 150 Q110 85 200 20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="95" cy="70" rx="16" ry="34" stroke="currentColor" strokeWidth="3" transform="rotate(-25 95 70)" />
        <ellipse cx="150" cy="95" rx="34" ry="15" stroke="currentColor" strokeWidth="3" transform="rotate(-12 150 95)" />
      </svg>

      {/* Main Floating White Card */}
      <div className="relative z-10 w-full max-w-[1020px] bg-white rounded-[32px] shadow-elevated grid grid-cols-1 lg:grid-cols-12 overflow-hidden border border-stone-100 min-h-[580px]">
        {/* Left Visual Column with Stamp Badge & Organic Brown Curve */}
        <div className="relative lg:col-span-6 flex flex-col justify-between overflow-hidden bg-white min-h-[260px] lg:min-h-full">
          <div className="relative z-20 p-6 sm:p-8">
            <div className="w-20 h-20 rounded-full bg-poci-brown text-white flex flex-col items-center justify-center shadow-lg ring-4 ring-amber-900/10 border-2 border-dashed border-amber-200/40">
              <CupSoda className="w-6 h-6 text-poci-orange mb-0.5" />
              <span className="font-extrabold text-xs tracking-wide italic">PociPOS</span>
            </div>
          </div>

          <svg
            className="hidden sm:block absolute top-14 right-4 w-48 h-72 text-poci-orange/70 z-10 pointer-events-none"
            viewBox="0 0 200 300"
            fill="none"
            aria-hidden="true"
          >
            <path d="M25 180 Q75 110 135 40" stroke="#B68B56" strokeWidth="2" />
            <ellipse cx="62" cy="118" rx="8" ry="18" stroke="#B68B56" strokeWidth="1.8" transform="rotate(-35 62 118)" />
            <ellipse cx="88" cy="90" rx="8" ry="18" stroke="#B68B56" strokeWidth="1.8" transform="rotate(-35 88 90)" />
            <ellipse cx="114" cy="62" rx="8" ry="17" stroke="#B68B56" strokeWidth="1.8" transform="rotate(-35 114 62)" />
            <ellipse cx="90" cy="134" rx="17" ry="8" stroke="#B68B56" strokeWidth="1.8" transform="rotate(-10 90 134)" />
            <ellipse cx="116" cy="104" rx="17" ry="8" stroke="#B68B56" strokeWidth="1.8" transform="rotate(-10 116 104)" />
            <ellipse cx="145" cy="185" rx="15" ry="10" stroke="#B68B56" strokeWidth="1.8" transform="rotate(20 145 185)" />
            <ellipse cx="165" cy="212" rx="16" ry="10" stroke="#B68B56" strokeWidth="1.8" transform="rotate(-15 165 212)" />
            <ellipse cx="152" cy="240" rx="15" ry="10" stroke="#B68B56" strokeWidth="1.8" transform="rotate(25 152 240)" />
          </svg>

          <div className="relative mt-auto w-[92%] h-[230px] sm:h-[380px] lg:h-[430px] rounded-tr-[240px] rounded-br-[140px] bg-poci-brown p-3.5 pr-5 pt-4 shadow-inner overflow-hidden">
            <div className="w-full h-full rounded-tr-[225px] rounded-br-[128px] overflow-hidden relative bg-gradient-to-br from-[#3D2115] via-[#693D2A] to-[#B66A34] flex items-center justify-center">
              <svg viewBox="0 0 420 420" className="w-full h-full object-cover" aria-hidden="true">
                <defs>
                  <radialGradient id="glow" cx="50%" cy="45%" r="55%">
                    <stop offset="0%" stopColor="#F8C488" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#2B160D" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="brewTea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E58B3C" />
                    <stop offset="100%" stopColor="#6D2E10" />
                  </linearGradient>
                </defs>
                <rect width="420" height="420" fill="url(#glow)" />
                <ellipse cx="145" cy="135" rx="68" ry="52" fill="#8C4828" />
                <ellipse cx="145" cy="86" rx="34" ry="12" fill="#A65A35" />
                <circle cx="145" cy="74" r="9" fill="#D98B48" />
                <path d="M78 125 C45 110 45 165 82 158" stroke="#8C4828" strokeWidth="14" fill="none" strokeLinecap="round" />
                <path d="M206 130 Q245 120 262 152" stroke="#8C4828" strokeWidth="15" fill="none" strokeLinecap="round" />
                <path d="M262 154 Q266 210 260 270" stroke="#F09D46" strokeWidth="9" strokeLinecap="round" fill="none" />
                <path d="M198 232 H322 L306 364 C305 373 297 380 288 380 H232 C223 380 215 373 214 364 Z" fill="#FFFDF9" opacity="0.93" />
                <path d="M204 256 H316 L303 358 C302 366 296 372 288 372 H232 C224 372 218 366 217 358 Z" fill="url(#brewTea)" />
                <rect x="220" y="268" width="26" height="24" rx="6" fill="#FFF" opacity="0.5" transform="rotate(-12 233 280)" />
                <rect x="266" y="274" width="26" height="24" rx="6" fill="#FFF" opacity="0.42" transform="rotate(14 279 286)" />
                <rect x="242" y="302" width="25" height="23" rx="6" fill="#FFF" opacity="0.32" />
                <path d="M260 250 C260 228 288 224 290 244 C280 255 266 255 260 250 Z" fill="#39845C" />
                <rect x="165" y="380" width="190" height="12" rx="6" fill="#23120B" />
              </svg>
              <div className="absolute bottom-4 left-5 right-8 bg-black/45 backdrop-blur-sm rounded-2xl px-4 py-2.5 text-white border border-white/10">
                <p className="text-xs font-bold text-amber-200">Sistem Informasi Es Teh Poci</p>
                <p className="text-[11px] text-white/85">
                  Penjualan kasir & pengendalian stok bahan baku terintegrasi
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="relative lg:col-span-6 flex flex-col justify-center px-7 py-10 sm:px-12 lg:px-14">
          <div className="max-w-md w-full mx-auto relative z-10">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight flex items-center gap-2">
              Selamat Datang Kembali! <span className="text-2xl" aria-hidden="true">👋</span>
            </h1>
            <p className="text-sm font-semibold text-poci-orange-dark mt-1">
              Kelola penjualan kasir & stok Es Teh Poci dalam satu platform.
            </p>

            {errorMsg && (
              <div
                role="alert"
                aria-live="assertive"
                className="mt-5 p-3.5 rounded-xl bg-poci-red-soft border border-poci-red/25 flex items-start gap-2.5 text-poci-red text-xs font-semibold"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-bold text-stone-700 mb-1.5"
                >
                  Email atau Username
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="nama@pocipos.id atau username"
                  autoComplete="username"
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-poci-orange/40 focus:border-poci-orange transition"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-stone-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password Anda"
                    autoComplete="current-password"
                    className="w-full pl-4 pr-11 py-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-poci-orange/40 focus:border-poci-orange transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-poci-brown transition"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <label
                  htmlFor="login-remember"
                  className="inline-flex items-center gap-2 cursor-pointer text-stone-600 font-medium select-none"
                >
                  <input
                    id="login-remember"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-stone-300 text-poci-brown focus:ring-poci-orange accent-[#693D2A]"
                  />
                  Ingat saya
                </label>
                <button
                  type="button"
                  onClick={() => setShowResetHint((v) => !v)}
                  className="font-semibold text-poci-orange-dark hover:text-poci-brown transition"
                >
                  Lupa password?
                </button>
              </div>

              {showResetHint && (
                <div className="p-3.5 rounded-xl bg-poci-cream text-[11px] text-poci-brown border border-poci-brown/15 space-y-1">
                  <p>
                    <strong>Untuk Kasir, Admin & Pengelola Stok:</strong> Hubungi{' '}
                    <strong>Owner</strong> atau <strong>Admin</strong> outlet untuk mengatur ulang
                    password melalui menu <em>Karyawan & Pengguna</em>.
                  </p>
                  <p>
                    <strong>Untuk Owner:</strong> Jika lupa password akun utama, jalankan ulang{' '}
                    <code className="px-1 py-0.5 bg-white rounded">npm run db:seed</code> atau
                    perbarui <code className="px-1 py-0.5 bg-white rounded">password_hash</code>{' '}
                    pada tabel <code className="px-1 py-0.5 bg-white rounded">users</code>.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-poci-brown hover:bg-poci-brown-dark text-white font-bold text-sm shadow-md shadow-poci-brown/20 transition disabled:opacity-60"
              >
                {submitting ? 'Memverifikasi Kredensial...' : 'Masuk'}
              </button>
            </form>

            {SHOW_DEMO_ACCOUNTS && (
              <div className="mt-7 pt-5 border-t border-stone-100">
                <p className="text-[11px] font-semibold text-stone-400 flex items-center gap-1.5 mb-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-poci-orange" />
                  Isi Cepat Akun Demo Seeder (Mode Pengembangan):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.label}
                      type="button"
                      onClick={() => {
                        setIdentifier(acc.id);
                        setPassword(acc.pass);
                        setErrorMsg('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-poci-cream hover:bg-poci-orange hover:text-white text-poci-brown text-[11px] font-bold transition"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <svg
            className="hidden sm:block absolute bottom-0 right-0 w-80 h-28 text-[#B68B56]/60 pointer-events-none"
            viewBox="0 0 360 120"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M10 120 C50 65, 130 65, 185 95 C235 120, 295 35, 360 20"
              stroke="currentColor"
              strokeWidth="2.2"
              fill="none"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
