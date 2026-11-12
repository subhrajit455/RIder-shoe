import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ROLES } from '@younora/shared-constants';
import { authService } from '../services/auth.service';
import { getAdminToken, setAdminToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getAdminToken());
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate user profile on initial mount if token exists
  const hydrateUser = useCallback(async () => {
    const existingToken = getAdminToken();
    if (!existingToken) {
      setUser(null);
      setIsLoading(false);
      return;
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
    setUser(data.admin);
    setToken(data.accessToken);
    return data.admin;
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

