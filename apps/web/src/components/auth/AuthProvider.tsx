'use client';

import { ApiError } from '@lms/api-client';
import type { AuthUser } from '@lms/shared';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '@/lib/api';

interface AuthState {
  /** undefined = still loading, null = signed out. */
  user: AuthUser | null | undefined;
  /** True while the API can't be reached (user stays "loading", we keep retrying). */
  offline: boolean;
  setUser: (user: AuthUser | null) => void;
  reload: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  const reload = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
      return me;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUser(null);
        return null;
      }
      throw err;
    }
  }, []);

  // Only a real 401/403 means signed out. If the API can't be reached (restart, flaky mobile data),
  // keep retrying instead of bouncing the user to the sign-in page.
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    // middleware.ts sets this when a session cookie exists. Without it there's no session to check,
    // so skip the two 401s (/auth/me, then /auth/refresh) a signed-out visitor would get.
    if (!/(?:^|;\s*)signed_in=1(?:;|$)/.test(document.cookie)) {
      setUser(null);
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = (delay: number) => {
      reload().then(
        () => !cancelled && setOffline(false),
        () => {
          if (cancelled) return;
          setOffline(true);
          timer = setTimeout(() => attempt(Math.min(delay * 2, 15_000)), delay);
        },
      );
    };
    attempt(1000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [reload]);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => undefined);
    setUser(null);
    router.replace('/login');
    router.refresh();
  }, [router]);

  const value = useMemo(() => ({ user, offline, setUser, reload, logout }), [user, offline, reload, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
