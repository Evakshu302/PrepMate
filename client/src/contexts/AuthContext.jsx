import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearAccessToken,
  setAccessToken,
  TOKEN_REFRESHED_EVENT,
  UNAUTHORIZED_EVENT,
} from '../api/axios';
import { authApi } from '../api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const bootstrapPromiseRef = useRef(null);

  const applySession = useCallback((accessToken, userData) => {
    setAccessToken(accessToken || null);
    setToken(accessToken || null);
    if (userData) setUser(userData);
  }, []);

  const clearSession = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  // Restore session on first load via the httpOnly refresh-token cookie so
  // access tokens never need to be persisted in localStorage.
  useEffect(() => {
    let cancelled = false;
    if (!bootstrapPromiseRef.current) {
      bootstrapPromiseRef.current = authApi.refresh().catch(() => null);
    }

    bootstrapPromiseRef.current.then((refreshed) => {
      if (cancelled) return;
      if (refreshed?.accessToken && refreshed?.user) {
        applySession(refreshed.accessToken, refreshed.user);
      } else {
        clearSession();
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [applySession, clearSession]);

  // Keep React auth state synced with silent token refreshes or 401 cleanups.
  useEffect(() => {
    const onUnauthorized = () => clearSession();
    const onRefreshed = (event) => {
      const refreshed = event.detail;
      if (refreshed?.accessToken) {
        applySession(refreshed.accessToken, refreshed.user);
      }
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    window.addEventListener(TOKEN_REFRESHED_EVENT, onRefreshed);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
      window.removeEventListener(TOKEN_REFRESHED_EVENT, onRefreshed);
    };
  }, [applySession, clearSession]);

  const login = useCallback(
    async (credentials) => {
      const result = await authApi.login(credentials);
      applySession(result.accessToken, result.user);
      return result.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (details) => {
      const result = await authApi.register(details);
      applySession(result.accessToken, result.user);
      return result.user;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Best effort: always clear the local session.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const currentUser = await authApi.me();
    setUser(currentUser);
    return currentUser;
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'admin',
      isLoading,
      login,
      register,
      logout,
      refreshUser,
      setUser,
      applySession,
      clearSession,
    }),
    [token, user, isLoading, login, register, logout, refreshUser, applySession, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
