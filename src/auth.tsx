import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  authApi,
  readSession,
  writeSession,
  type Session,
} from "./api";

type AuthContextValue = {
  session: Session | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}

function getInitialSession(): Session | null {
  const session = readSession();

  // Remove malformed or expired session data instead of leaving stale data behind.
  if (!session) {
    writeSession(null);
    return null;
  }

  if (
    typeof session.token !== "string" ||
    !session.token ||
    typeof session.expiresAt !== "number" ||
    !Number.isFinite(session.expiresAt) ||
    !session.user ||
    typeof session.user.email !== "string"
  ) {
    writeSession(null);
    return null;
  }

  return session;
}

export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(getInitialSession);

  const logout = useCallback(() => {
    writeSession(null);
    setSession(null);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const nextSession = await authApi.login(email.trim(), password);

      if (
        !nextSession?.token ||
        !Number.isFinite(nextSession.expiresAt) ||
        nextSession.expiresAt <= Date.now()
      ) {
        throw new Error("The login service returned an invalid session.");
      }

      writeSession(nextSession);
      setSession(nextSession);
    },
    []
  );

  useEffect(() => {
    const handleUnauthorized = () => logout();

    // Keep multiple open tabs in sync when a user logs in or logs out.
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "hdp:session" || event.key === null) {
        setSession(readSession());
      }
    };

    window.addEventListener("hdp:unauthorized", handleUnauthorized);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("hdp:unauthorized", handleUnauthorized);
      window.removeEventListener("storage", handleStorage);
    };
  }, [logout]);

  useEffect(() => {
    if (!session) return;

    const remaining = session.expiresAt - Date.now();

    if (remaining <= 0) {
      logout();
      return;
    }

    const timer = window.setTimeout(logout, remaining);
    return () => window.clearTimeout(timer);
  }, [session, logout]);

  const value = useMemo(
    () => ({ session, login, logout }),
    [session, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function RequireAuth() {
  const { session } = useAuth();
  const location = useLocation();

  return session ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace state={{ from: location }} />
  );
}
