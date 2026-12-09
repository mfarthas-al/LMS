import type { HomeData } from '@lms/shared';

/** Browser: same-site API path (proxied in hosting) or the local API. */
export const BROWSER_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/** Server: the API origin directly (the relative proxy path only works in a browser). */
function serverApiUrl(): string {
  const target = process.env.API_PROXY_TARGET?.replace(/\/+$/, '');
  if (target) return `${target}/api/v1`;
  return /^https?:\/\//.test(BROWSER_API_URL) ? BROWSER_API_URL : 'http://localhost:4000/api/v1';
}

/**
 * Home page data, fetched on the server and cached with the page (see `revalidate` in the page).
 * Gives up quickly: the free API host can take ~50 s to wake, and the page must never wait for it.
 * On failure the page renders without live sections and the browser fetches the data instead.
 */
export async function getHomeData(): Promise<HomeData | null> {
  try {
    const res = await fetch(`${serverApiUrl()}/public/home`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as HomeData;
  } catch {
    return null;
  }
}

export async function fetchHomeDataInBrowser(): Promise<HomeData | null> {
  try {
    const res = await fetch(`${BROWSER_API_URL}/public/home`);
    return res.ok ? ((await res.json()) as HomeData) : null;
  } catch {
    return null;
  }
}
