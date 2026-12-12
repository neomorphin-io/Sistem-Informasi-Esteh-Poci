import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, {
  clearApiCache,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
  updateStoredUser,
  clearStoredAuth,
} from '../services/api';

const AuthContext = createContext(null);

export function getDefaultRouteForRole(role) {
  switch (role) {
    case 'OWNER':
    case 'ADMIN':
      return '/dashboard';
    case 'KASIR':
      return '/cashier';
    case 'PENGELOLA_STOK':
      return '/inventory';
    default:
      return '/login';
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [settings, setSettings] = useState(null);
  // Bila sesi sudah tersimpan di perangkat, langsung tampilkan aplikasi dan
  // validasi profil di latar belakang (tanpa layar loading penuh).
  const [loading, setLoading] = useState(() => !user);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me', { noCache: true });
      const { user: fetchedUser, settings: fetchedSettings } = res.data.data;
      setUser(fetchedUser);
      setSettings(fetchedSettings);
      updateStoredUser(fetchedUser);
    } catch {
      clearStoredAuth();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (identifier, password, rememberMe = true) => {
    const res = await api.post('/auth/login', { identifier, password });
    const { token, user: loggedUser, settings: bizSettings } = res.data.data;
    clearApiCache();
    setStoredAuth(token, loggedUser, rememberMe);
    setUser(loggedUser);
    setSettings(bizSettings);
    return loggedUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error on logout
    } finally {
      clearStoredAuth();
      clearApiCache();
      setUser(null);
    }
  };

  const updateLocalUser = (nextUser) => {
    setUser(nextUser);
    updateStoredUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        setSettings,
        loading,
        login,
        logout,
        refreshProfile,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
