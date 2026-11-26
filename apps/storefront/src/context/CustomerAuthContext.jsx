import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setCustomerToken } from '../services/api';

const CustomerAuthContext = createContext(null);

const CUSTOMER_PROFILE_KEY = 'ynr_cust_profile';

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(() => {
    try {
      const saved = localStorage.getItem(CUSTOMER_PROFILE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const handleExpired = () => {
      setCustomer(null);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('ynr:cust_session_expired', handleExpired);
      return () => window.removeEventListener('ynr:cust_session_expired', handleExpired);
    }
  }, []);

  // Verify hydrated localStorage customer profile against backend session on mount (skip in test mode)
  useEffect(() => {
    if (import.meta.env?.MODE === 'test' || !customer) return;
    let cancelled = false;
    api
      .get('/auth/customer/me')
      .then((res) => {
        if (cancelled) return;
        const fresh = res?.data?.user || res?.data || res?.user;
        if (fresh && fresh._id) {
          setCustomer(fresh);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.status || err?.response?.status;
        if (status === 401 || status === 403) {
          setCustomerToken(null);
          setCustomer(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (customer) {
      localStorage.setItem(CUSTOMER_PROFILE_KEY, JSON.stringify(customer));
    } else {
      localStorage.removeItem(CUSTOMER_PROFILE_KEY);
    }
  }, [customer]);

  const login = async (identifierOrEmail, password) => {
    setIsLoading(true);
    try {
      const clean = String(identifierOrEmail).trim();
      const isEmail = clean.includes('@');
      const payload = isEmail
        ? { email: clean.toLowerCase(), password }
        : { identifier: clean, password };
      const res = await api.post('/auth/customer/login', payload);
      const data = res?.data || res;
      const user = data.user || data.customer;
      const token = data.accessToken || data.token;
      if (token) {
        setCustomerToken(token);
      }
      setCustomer(user);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new window.CustomEvent('ynr:cust_logged_in', { detail: { user, token } }));
      }
      return user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (payload) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/customer/register', payload);
      const data = res?.data || res;
      const user = data.user || data.customer;
      const token = data.accessToken || data.token;
      if (token) {
        setCustomerToken(token);
      }
      setCustomer(user);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new window.CustomEvent('ynr:cust_logged_in', { detail: { user, token } }));
      }
      return user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/customer/logout').catch(() => {});
    } finally {
      setCustomerToken(null);
      setCustomer(null);
      localStorage.removeItem(CUSTOMER_PROFILE_KEY);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new window.CustomEvent('ynr:cust_logged_out'));
      }
    }
  };

  const refreshProfile = async () => {
    try {
      const res = await api.get('/me');
      const data = res?.data || res;
      if (data) {
        setCustomer((prev) => ({ ...prev, ...data }));
        return data;
      }
    } catch {
      // Ignore if unauthenticated
    }
    return null;
  };

  const isReseller = customer?.resellerStatus === 'APPROVED' || customer?.isReseller === true;

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        isAuthenticated: Boolean(customer),
        isReseller,
        isLoading,
        login,
        register,
        logout,
        refreshProfile,
        setCustomer,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    return {
      customer: null,
      isAuthenticated: false,
      isReseller: false,
      isLoading: false,
      login: async () => {},
      register: async () => {},
      logout: async () => {},
      refreshProfile: async () => {},
      setCustomer: () => {},
    };
  }
  return ctx;
}

export default CustomerAuthContext;

