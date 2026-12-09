import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [premium, setPremium] = useState(false);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((payload) => {
    setUser(payload?.user ?? null);
    setPremium(Boolean(payload?.premium));
    setSubscription(payload?.subscription ?? null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const payload = await api.me();
      apply(payload);
      return payload;
    } catch {
      apply({ user: null, premium: false, subscription: null });
      return null;
    }
  }, [apply]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const payload = await api.me();
        if (alive) apply(payload);
      } catch {
        if (alive) apply({ user: null, premium: false, subscription: null });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [apply]);

  const login = useCallback(
    async (email, password) => {
      const payload = await api.login(email, password);
      apply(payload);
      return payload;
    },
    [apply],
  );

  const register = useCallback(
    async (name, email, password) => {
      const payload = await api.register(name, email, password);
      apply(payload);
      return payload;
    },
    [apply],
  );

  const logout = useCallback(async () => {
    await api.logout();
    apply({ user: null, premium: false, subscription: null });
  }, [apply]);

  const value = useMemo(
    () => ({ user, premium, subscription, loading, login, register, logout, refresh, apply }),
    [user, premium, subscription, loading, login, register, logout, refresh, apply],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return context;
}
