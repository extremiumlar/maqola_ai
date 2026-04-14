import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  changePassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
} from "../../api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getCurrentUser();
        if (active) setUser(data.user || null);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      isAuthenticated: Boolean(user),
      register: async ({ fullName, email, password }) => {
        const data = await registerUser({ fullName, email, password });
        setUser(data.user || null);
      },
      login: async ({ email, password }) => {
        const data = await loginUser({ email, password });
        setUser(data.user || null);
      },
      logout: async () => {
        await logoutUser();
        setUser(null);
      },
      updateProfile: async (payload) => {
        const data = await updateProfile(payload);
        setUser(data.user || null);
      },
      changePassword: async (payload) => {
        const data = await changePassword(payload);
        setUser(data.user || null);
      },
    }),
    [user, authLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth AuthProvider ichida ishlatilishi kerak.");
  return ctx;
}

