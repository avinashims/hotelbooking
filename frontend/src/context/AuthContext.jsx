import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    api.me()
      .then((res) => setUser(res.data))
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      authOpen,
      setAuthOpen,
      async login(payload) {
        const res = await api.login(payload);
        setToken(res.token);
        setUser(res.data);
        setAuthOpen(false);
        return res;
      },
      async register(payload) {
        const res = await api.register(payload);
        setToken(res.token);
        setUser(res.data);
        setAuthOpen(false);
        return res;
      },
      async registerPartner(payload) {
        const res = await api.registerPartner(payload);
        setToken(res.token);
        setUser(res.data);
        setAuthOpen(false);
        return res;
      },
      logout() {
        setToken(null);
        setUser(null);
      },
      setUser,
    }),
    [user, ready, authOpen]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
