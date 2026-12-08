/** @type {import('next').NextConfig} */

const isDev = process.env.NODE_ENV !== 'production';
// Must match the fallback in src/lib/api.ts. Next only loads apps/web/.env*, not the repo-root .env.
// In hosting this is the relative "/api/v1": the browser calls this site, which proxies to the API
// (see rewrites below), so session cookies stay first-party.
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
const apiOrigin = /^https?:\/\//.test(apiUrl) ? new URL(apiUrl).origin : '';
/** Server-only: where /api/v1/* is forwarded, e.g. https://lms-api.onrender.com. Unset locally. */
const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/+$/, '');
if (!/^https?:\/\//.test(apiUrl) && !apiProxyTarget) {
  throw new Error('NEXT_PUBLIC_API_URL is relative, so API_PROXY_TARGET must be set to the API origin.');
}

// Security headers applied to every page.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // HSTS on localhost would force https for every local project, so production only.
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]),
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // Next's dev server (React Refresh) needs eval; production builds don't.
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://www.youtube.com https://s.ytimg.com`,
      // YouTube privacy-enhanced embeds + PayHere checkout
      // blob: = payment slip previews (PDF) fetched with the user's session
      'frame-src blob: https://www.youtube-nocookie.com https://www.youtube.com https://sandbox.payhere.lk https://www.payhere.lk',
      "img-src 'self' data: blob: https://i.ytimg.com",
      "style-src 'self' 'unsafe-inline'",
      `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ''}`,
      "form-action 'self' https://sandbox.payhere.lk https://www.payhere.lk",
      "frame-ancestors 'none'",
    ].join('; '),
  },
];

const nextConfig = {
  // Standalone output = small, host-agnostic Docker image. It needs symlinks, which Windows
  // blocks without Developer Mode, so it's only enabled on Linux/macOS (Docker, CI).
  output: process.platform === 'win32' ? undefined : 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@lms/shared', '@lms/api-client'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    // Same-site API: the browser talks only to this site, and the host forwards /api/v1/* to the
    // API. Cookies set by the API then belong to this site, so sign-in survives the different
    // domains of the web host (Vercel) and the API host (Render).
    return apiProxyTarget ? [{ source: '/api/v1/:path*', destination: `${apiProxyTarget}/api/v1/:path*` }] : [];
  },
};

export default nextConfig;
