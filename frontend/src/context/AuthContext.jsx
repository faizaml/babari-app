import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authApi,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const refreshMe = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return null;
    }
    try {
      const profile = await authApi.me();
      if (getStoredToken() !== activeToken) {
        return null;
      }
      setStoredAuth(activeToken, profile);
      setUser(profile);
      setToken(activeToken);
      return profile;
    } catch {
      clearStoredAuth();
      setUser(null);
      setToken(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const onUnauthorized = () => {
      clearStoredAuth();
      setUser(null);
      setToken(null);
    };
    window.addEventListener('babari:unauthorized', onUnauthorized);
    return () => window.removeEventListener('babari:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await authApi.login(email, password);
    setStoredAuth(res.access_token, res.user);
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await authApi.register(payload);
    setStoredAuth(res.access_token, res.user);
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  const updateGuardrails = useCallback(async (payload) => {
    const updated = await authApi.updateGuardrails(payload);
    const activeToken = getStoredToken();
    setStoredAuth(activeToken, updated);
    setUser(updated);
    return updated;
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const res = await authApi.updateProfile(payload);
    setStoredAuth(res.access_token, res.user);
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshMe,
        updateGuardrails,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
