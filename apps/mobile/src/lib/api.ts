import { ApiError, createApiClient, createAuthApi, createEnrollApi, createLearnApi } from '@lms/api-client';
import { CLIENT_TYPE_HEADER, type AuthResponse } from '@lms/shared';
import { API_URL } from './config';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './secure-storage';

const headers = { [CLIENT_TYPE_HEADER]: 'mobile' };

/** Called when the API says the session ended for good (refresh failed). Set by AuthProvider. */
let onSignedOut: (() => void) | null = null;
export function setSignedOutHandler(fn: (() => void) | null) {
  onSignedOut = fn;
}

/** Swaps the stored refresh token for a new pair. True if the session is still valid. */
async function refreshSession(): Promise<boolean> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (res.ok) {
      const body = (await res.json()) as AuthResponse;
      if (body.accessToken && body.refreshToken) await saveTokens(body.accessToken, body.refreshToken);
      return true;
    }
    if (res.status === 401) {
      const body = (await res.json().catch(() => undefined)) as { code?: string } | undefined;
      if (body?.code === 'REFRESH_RACE') return true; // another request refreshed first
      await clearTokens();
      onSignedOut?.();
    }
    return false;
  } catch {
    return false; // offline: keep the tokens, try again later
  }
}

/**
 * Mobile API client. Tokens live in the Android Keystore (expo-secure-store) and go out as a
 * Bearer header. On a 401 the refresh token is swapped for a new pair once, then the call is retried.
 */
export const api = createApiClient({
  baseUrl: API_URL,
  headers,
  getToken: getAccessToken,
  refresh: refreshSession,
});

export const authApi = createAuthApi(api);
export const enrollApi = createEnrollApi(api);
export const learnApi = createLearnApi(api);

/** A local file to upload: React Native reads it straight from the phone's storage. */
export interface LocalFile {
  uri: string;
  name: string;
  type: string;
}

/**
 * Multipart upload through React Native's XMLHttpRequest. Expo SDK 52+ replaces `fetch` with
 * expo/fetch, which doesn't take local files in FormData; React Native's own networking does.
 * Same auth as `api`: Bearer token, one refresh-and-retry on 401, errors as ApiError.
 */
export async function uploadForm<T>(path: string, fields: Record<string, string>, files: Record<string, LocalFile>): Promise<T> {
  const send = (token: string | null) =>
    new Promise<{ status: number; body: unknown }>((resolve, reject) => {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) form.append(k, v);
      for (const [k, f] of Object.entries(files)) form.append(k, f as unknown as Blob);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_URL}${path}`);
      xhr.timeout = 60_000;
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.setRequestHeader(CLIENT_TYPE_HEADER, 'mobile');
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.onload = () => {
        let body: unknown;
        try {
          body = xhr.responseText ? JSON.parse(xhr.responseText) : undefined;
        } catch {
          body = undefined;
        }
        resolve({ status: xhr.status, body });
      };
      xhr.onerror = () => reject(new TypeError('Network request failed'));
      xhr.ontimeout = () => reject(new TypeError('Network request timed out'));
      xhr.send(form);
    });

  let res = await send(await getAccessToken());
  if (res.status === 401 && (await refreshSession())) res = await send(await getAccessToken());
  if (res.status < 200 || res.status >= 300) throw new ApiError(res.status, res.body);
  return res.body as T;
}
