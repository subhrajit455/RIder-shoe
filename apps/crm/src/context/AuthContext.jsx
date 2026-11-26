import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ROLES } from '@younora/shared-constants';
import { authService } from '../services/auth.service';
import { api, getAdminToken, setAdminToken } from '../services/api';

export const AuthContext = createContext(null);

function isTokenExpired(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false; // Non-JWT or test tokens are not expired
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(base64);
    const payload = JSON.parse(decoded);
    if (!payload.exp) return false;
    return (payload.exp * 1000) <= Date.now() + 15000;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getAdminToken());
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate user profile on initial mount if token exists
  const hydrateUser = useCallback(async () => {
    let existingToken = getAdminToken();
    if (!existingToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    // Proactively refresh if token has expired to avoid 401
    if (isTokenExpired(existingToken)) {
      try {
        const fallbackRt =
          typeof window !== 'undefined' ? window.localStorage?.getItem('ynr_admin_rt') : null;
        const refreshRes = await api.post(
          '/auth/admin/refresh',
          fallbackRt ? { refreshToken: fallbackRt } : {}
        );
        const nextToken = refreshRes?.data?.accessToken || refreshRes?.accessToken;
        const nextRt = refreshRes?.data?.refreshToken || refreshRes?.refreshToken;
        if (nextToken) {
          existingToken = nextToken;
          setAdminToken(nextToken);
          setToken(nextToken);
          if (nextRt && typeof window !== 'undefined') {
            window.localStorage?.setItem('ynr_admin_rt', nextRt);
          }
        } else {
          setUser(null);
          setToken(null);
          setAdminToken(null);
          setIsLoading(false);
          return;
        }
      } catch {
        setUser(null);
        setToken(null);
        setAdminToken(null);
        setIsLoading(false);
        return;
      }
    }

    try {
      const profile = await authService.getProfile();
      setUser(profile);
      setToken(existingToken);
    } catch {
      // If profile fetch fails and refresh fails, reset state
      setUser(null);
      setToken(null);
      setAdminToken(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateUser();
  }, [hydrateUser]);

  const login = async (email, password) => {
    const data = await authService.login({ email, password });
    const adminUser = data.user || data.admin;
    setUser(adminUser);
    setToken(data.accessToken);
    return adminUser;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setToken(null);
      setAdminToken(null);
    }
  };

  const refreshUser = async () => {
    const profile = await authService.getProfile();
    setUser(profile);
    return profile;
  };

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;

  /**
   * Check if the authenticated user has a specific permission.
   * SUPER_ADMIN automatically has all permissions.
   */
  const hasPermission = useCallback(
    (permission) => {
      if (!user) return false;
      if (user.role === ROLES.SUPER_ADMIN) return true;
      if (!Array.isArray(user.permissions)) return false;
      return user.permissions.includes(permission);
    },
    [user]
  );

  /**
   * Check if the authenticated user has any of the listed permissions.
   */
  const hasAnyPermission = useCallback(
    (permissions = []) => {
      if (!user) return false;
      if (user.role === ROLES.SUPER_ADMIN) return true;
      if (!Array.isArray(user.permissions)) return false;
      return permissions.some(perm => user.permissions.includes(perm));
    },
    [user]
  );

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user && token),
    isLoading,
    isSuperAdmin,
    login,
    logout,
    refreshUser,
    hasPermission,
    hasAnyPermission,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

