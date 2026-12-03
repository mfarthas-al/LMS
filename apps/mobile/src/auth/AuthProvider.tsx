import { ApiError } from '@lms/api-client';
import type { AuthResponse, AuthUser, LoginInput, RegisterInput } from '@lms/shared';
import Constants from 'expo-constants';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi, setSignedOutHandler } from '@/lib/api';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from '@/lib/secure-storage';

interface AuthState {
  /** undefined = still checking stored tokens, null = signed out. */
  user: AuthUser | null | undefined;
  /** True while the API can't be reached on start-up (we keep retrying). */
  offline: boolean;
  signIn: (input: Omit<LoginInput, 'deviceName'>) => Promise<AuthUser>;
  signUp: (input: RegisterInput) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  setUser: (u: AuthUser) => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Label shown in "Signed-in devices" on the website, e.g. "Pixel 7". */
const deviceName = (Constants.deviceName ?? 'Android phone').slice(0, 100);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null | undefined>(undefined);
  const [offline, setOffline] = useState(false);

  // Restore the session from the keystore. Only a real 401/403 signs out; network errors retry.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = async (delay: number) => {
      if (!(await getAccessToken()) && !(await getRefreshToken())) {
        if (!cancelled) setUserState(null);
        return;
      }
      try {
        const me = await authApi.me();
        if (!cancelled) {
          setUserState(me);
          setOffline(false);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await clearTokens();
          setUserState(null);
        } else {
          setOffline(true);
          timer = setTimeout(() => attempt(Math.min(delay * 2, 15_000)), delay);
        }
      }
    };
    void attempt(1000);
    setSignedOutHandler(() => setUserState(null));
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setSignedOutHandler(null);
    };
  }, []);

  const finish = useCallback(async (res: AuthResponse) => {
    if (!res.accessToken || !res.refreshToken) throw new Error('The server did not return a mobile session.');
    await saveTokens(res.accessToken, res.refreshToken);
    setUserState(res.user);
    return res.user;
  }, []);

  const signIn = useCallback(
    async (input: Omit<LoginInput, 'deviceName'>) => finish(await authApi.login({ ...input, deviceName })),
    [finish],
  );
  const signUp = useCallback(
    async (input: RegisterInput) => finish(await authApi.register({ ...input, deviceName })),
    [finish],
  );

  const signOut = useCallback(async () => {
    const refreshToken = await getRefreshToken();
    await authApi.logout(refreshToken ?? undefined).catch(() => undefined);
    await clearTokens();
    setUserState(null);
  }, []);

  const value = useMemo(
    () => ({ user, offline, signIn, signUp, signOut, setUser: setUserState }),
    [user, offline, signIn, signUp, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
