import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

const POST_LOGIN_REDIRECT_KEY = "phishlens-post-login-redirect";
const DUMMY_ORIGIN = "https://phishlens.local";

/** Return an in-app relative path (pathname + search + hash), or "/" if unsafe or /login. */
export function safeRedirectPath(raw: unknown): string {
  if (
    typeof raw !== "string" ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    /[\u0000-\u001f\u007f\\]/.test(raw)
  ) {
    return "/";
  }
  try {
    const parsed = new URL(raw, DUMMY_ORIGIN);
    if (
      parsed.origin !== DUMMY_ORIGIN ||
      parsed.pathname.startsWith("//") ||
      parsed.pathname === "/login"
    ) {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

export function resolveLoginRedirect(state: unknown, search: string): string {
  const from = (state as { from?: unknown } | null)?.from;
  if (from !== undefined && from !== null) return safeRedirectPath(from);
  const next = new URLSearchParams(search).get("next");
  if (next) return safeRedirectPath(next);
  return "/";
}

export function setPostLoginRedirect(path: string): void {
  const safe = safeRedirectPath(path);
  try {
    if (safe === "/") {
      sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
    } else {
      sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, safe);
    }
  } catch {
    /* ignore storage errors */
  }
}

export function peekPostLoginRedirect(): string | null {
  try {
    const raw = sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY);
    if (!raw) return null;
    const safe = safeRedirectPath(raw);
    return safe === "/" ? null : safe;
  } catch {
    return null;
  }
}

export function clearPostLoginRedirect(): void {
  try {
    sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
  } catch {
    /* ignore */
  }
}

export function consumePostLoginRedirect(): string | null {
  const target = peekPostLoginRedirect();
  clearPostLoginRedirect();
  return target;
}

type AuthValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signInAsGuest: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthValue>(() => ({
    session,
    user: session?.user ?? null,
    loading,
    signIn: async (email, password) => {
      if (!supabase) return "Authentication is disabled.";
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error && data.session) setSession(data.session);
      return error?.message ?? null;
    },
    signInAsGuest: async () => {
      if (!supabase) return "Authentication is disabled.";
      const { data, error } = await supabase.auth.signInAnonymously();
      if (!error && data.session) setSession(data.session);
      return error?.message ?? null;
    },
    signOut: async () => {
      clearPostLoginRedirect();
      if (supabase) await supabase.auth.signOut();
    },
  }), [session, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useSession(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, session } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = `${location.pathname}${location.search}${location.hash}`;
  const pendingRedirect = !loading && (!supabase || session) ? peekPostLoginRedirect() : null;

  useEffect(() => {
    if (loading || (supabase && !session)) return;
    const target = consumePostLoginRedirect();
    if (target && target !== currentPath) {
      navigate(target, { replace: true });
    }
  }, [loading, session, currentPath, navigate]);

  if (loading) return <p className="muted pad">Initializing authentication session...</p>;
  if (supabase && !session) {
    return <Navigate to="/login" state={{ from: safeRedirectPath(currentPath) }} replace />;
  }
  if (pendingRedirect && pendingRedirect !== currentPath) {
    return <p className="muted pad">Redirecting...</p>;
  }
  return <>{children}</>;
}
