import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export function getStoredToken() {
  return localStorage.getItem('pocipos_token') || sessionStorage.getItem('pocipos_token');
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('pocipos_user') || sessionStorage.getItem('pocipos_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(token, user, rememberMe = true) {
  localStorage.removeItem('pocipos_token');
  localStorage.removeItem('pocipos_user');
  sessionStorage.removeItem('pocipos_token');
  sessionStorage.removeItem('pocipos_user');

  const target = rememberMe ? localStorage : sessionStorage;
  if (token) target.setItem('pocipos_token', token);
  if (user) target.setItem('pocipos_user', JSON.stringify(user));
}

export function updateStoredUser(user) {
  if (localStorage.getItem('pocipos_token')) {
    localStorage.setItem('pocipos_user', JSON.stringify(user));
  } else if (sessionStorage.getItem('pocipos_token')) {
    sessionStorage.setItem('pocipos_user', JSON.stringify(user));
  }
}

export function clearStoredAuth() {
  localStorage.removeItem('pocipos_token');
  localStorage.removeItem('pocipos_user');
  sessionStorage.removeItem('pocipos_token');
  sessionStorage.removeItem('pocipos_user');
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (status === 401 && !url.includes('/auth/login')) {
      clearStoredAuth();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

/* ------------------------------------------------------------------ *
 * Cache GET singkat + penggabungan request kembar (in-flight dedupe).
 *
 * - Berpindah halaman bolak-balik tidak lagi menembak server berulang kali.
 * - Dua komponen yang meminta URL yang sama pada saat bersamaan hanya
 *   menghasilkan satu request jaringan.
 * - Setiap mutasi (POST/PUT/PATCH/DELETE) yang sukses mengosongkan cache
 *   sehingga data yang tampil selalu mencerminkan perubahan terbaru.
 * ------------------------------------------------------------------ */
const GET_CACHE_TTL_MS = 30 * 1000;
const getCache = new Map();

// Mutasi yang bersifat "baca saja" (tidak mengubah data) -> tidak perlu hapus cache.
const READ_ONLY_POSTS = ['/transactions/check-stock'];

function normalizeParams(params) {
  if (!params) return '';
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  return entries.length ? JSON.stringify(entries) : '';
}

function cacheKey(url, config) {
  const token = getStoredToken() || '';
  return `${token.slice(-16)}|${url}|${normalizeParams(config?.params)}`;
}

const rawGet = api.get.bind(api);

api.get = (url, config = {}) => {
  if (config.noCache) return rawGet(url, config);

  const key = cacheKey(url, config);
  const hit = getCache.get(key);

  if (hit && hit.expiresAt > Date.now()) {
    return hit.promise.then((res) => ({ ...res, data: structuredClone(res.data) }));
  }

  const promise = rawGet(url, config);
  getCache.set(key, { promise, expiresAt: Date.now() + GET_CACHE_TTL_MS });
  promise.catch(() => getCache.delete(key));
  return promise.then((res) => ({ ...res, data: structuredClone(res.data) }));
};

export function clearApiCache() {
  getCache.clear();
}

/** Panaskan cache di latar belakang (mis. saat kursor menyentuh menu). */
export function prefetch(url, config = {}) {
  api.get(url, config).catch(() => {});
}

['post', 'put', 'patch', 'delete'].forEach((method) => {
  const raw = api[method].bind(api);
  api[method] = async (url, ...rest) => {
    const res = await raw(url, ...rest);
    if (!READ_ONLY_POSTS.some((p) => String(url).startsWith(p))) {
      getCache.clear();
    }
    return res;
  };
});

export function extractErrorMessage(err, fallback = 'Terjadi kesalahan saat memproses permintaan.') {
  if (err?.response?.data?.message) {
    return err.response.data.message;
  }
  if (err?.code === 'ERR_NETWORK') {
    return 'Tidak dapat terhubung ke server backend PociPOS. Pastikan server backend aktif.';
  }
  return err?.message || fallback;
}

export default api;
