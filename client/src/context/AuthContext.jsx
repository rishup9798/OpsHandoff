import { createContext, useContext, useEffect, useState } from 'react';
import http, { companyStore, tokenStore } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

const activeOf = (user) => user?.memberships?.filter((m) => m.status === 'active') ?? [];

/** The selected membership, or the only one. Null when a choice is still needed. */
function pick(user) {
  const active = activeOf(user);
  const found = active.find((m) => m.companyId === companyStore.get()) ?? (active.length === 1 ? active[0] : null);
  if (found) companyStore.set(found.companyId);
  else if (user) companyStore.set(null);
  return found;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  // Restore the session after a page refresh.
  useEffect(() => {
    if (!tokenStore.get()) return;
    http
      .get('/auth/me')
      .then(({ data }) => setUser(data))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  async function authenticate(path, values) {
    const { data } = await http.post(path, values);
    tokenStore.set(data.token);
    setUser(data.user);
  }

  const membership = pick(user);
  const role = membership?.role;

  const value = {
    user,
    setUser,
    loading,
    membership,
    memberships: activeOf(user),
    role,
    // For showing the right controls. The server enforces every one of these.
    can: {
      write: Boolean(role) && role !== 'Viewer',
      moderate: role === 'Company Admin' || role === 'Department Manager',
      invite: role === 'Company Admin' || role === 'Department Manager',
      admin: role === 'Company Admin',
    },
    login: (values) => authenticate('/auth/login', values),
    register: (values) => authenticate('/auth/register', values),
    registerCompany: (values) => authenticate('/auth/register-company', values),
    refresh: async () => setUser((await http.get('/auth/me')).data),
    switchCompany: (companyId) => {
      companyStore.set(companyId);
      window.location.assign('/'); // start clean, so nothing from the other workspace stays on screen
    },
    logout: () => {
      tokenStore.clear();
      companyStore.set(null);
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
