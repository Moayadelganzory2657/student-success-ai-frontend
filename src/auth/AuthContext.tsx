import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AUTH_TOKEN_STORAGE_KEY } from "../api/client";
import type { AuthUser } from "../types/api";
import { ROLE_LABELS_AR } from "../lib/arabic";

const USER_STORAGE_KEY = "rs_auth_user";

export { ROLE_LABELS_AR };

interface AuthContextValue {
  user: AuthUser | null;
  token: string;
  isDemo: boolean;
  /** Counselor and parent are read-only in the UI; admin/teacher/demo can write. */
  canWrite: boolean;
  login: (token: string, user: AuthUser) => void;
  loginDemo: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const u = parsed as Partial<AuthUser>;
    if (!["admin", "teacher", "counselor", "parent"].includes(u.role ?? "")) return null;
    if (typeof u.email !== "string") return null;
    return u as AuthUser;
  } catch {
    return null;
  }
}

function readStoredToken(): string {
  try {
    return sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser());
  const [token, setToken] = useState<string>(() => readStoredToken());

  const persist = useCallback((nextToken: string, nextUser: AuthUser | null) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      if (nextToken) sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, nextToken);
      else sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      if (nextUser) sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
      else sessionStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // sessionStorage unavailable (private mode) — session stays in memory.
    }
  }, []);

  const login = useCallback(
    (nextToken: string, nextUser: AuthUser) => persist(nextToken, { ...nextUser, demo: false }),
    [persist]
  );

  const loginDemo = useCallback(() => {
    persist("", {
      email: "",
      role: "admin",
      name: "وضع تجريبي",
      student_id: null,
      class_name: null,
      demo: true,
    });
  }, [persist]);

  const logout = useCallback(() => persist("", null), [persist]);

  // API client fires this on a 401 with a stored token (expired session).
  useEffect(() => {
    const onExpired = () => {
      if (!readStoredUser()?.demo) logout();
    };
    window.addEventListener("rs-auth-expired", onExpired);
    return () => window.removeEventListener("rs-auth-expired", onExpired);
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isDemo: Boolean(user?.demo),
      canWrite: user?.role === "admin" || user?.role === "teacher",
      login,
      loginDemo,
      logout,
    }),
    [user, token, login, loginDemo, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("يجب استخدام سياق المصادقة داخل مزود المصادقة");
  return ctx;
}
