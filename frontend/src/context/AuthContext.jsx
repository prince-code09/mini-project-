import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { api, getToken, setToken, clearApiCache } from '../api/client';

const AuthContext = createContext(null);

function readCachedUser() {
  try {
    if (!getToken()) return null;
    const raw = localStorage.getItem('fth_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(u) {
  try {
    if (u) localStorage.setItem('fth_user', JSON.stringify(u));
    else localStorage.removeItem('fth_user');
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const initialUser = useMemo(() => readCachedUser(), []);
  const [user, setUser] = useState(initialUser);
  const [loading, setLoading] = useState(() => Boolean(getToken()) && !initialUser);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      writeCachedUser(null);
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((u) => {
        setUser(u);
        writeCachedUser(u);
      })
      .catch((err) => {
        if (err?.status === 401 || err?.status === 403 || !initialUser) {
          setToken(null);
          writeCachedUser(null);
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    clearApiCache();
    setToken(data.access_token);
    writeCachedUser(data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api.post('/auth/register', payload);
    clearApiCache();
    setToken(data.access_token);
    writeCachedUser(data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearApiCache();
    setToken(null);
    writeCachedUser(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const u = await api.get('/auth/me');
    writeCachedUser(u);
    setUser(u);
    return u;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser }),
    [user, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
