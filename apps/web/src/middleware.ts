import { NextResponse, type NextRequest } from 'next/server';

/** Readable by page scripts (the session cookies are httpOnly): "there may be a session". */
export const SESSION_HINT_COOKIE = 'signed_in';
const PROTECTED = /^\/(student|teacher|admin)(\/|$)/;

/**
 * 1. Redirects signed-out users away from /student, /teacher and /admin. This is a convenience
 *    only: every API call is authorised server-side.
 * 2. Keeps the signed_in hint cookie in step with the session cookies, so a signed-out visitor's
 *    browser doesn't call /auth/me and /auth/refresh (two 401s) on every page.
 */
export function middleware(req: NextRequest) {
  const hasSession = req.cookies.has('access_token') || req.cookies.has('refresh_token');
  if (!hasSession && PROTECTED.test(req.nextUrl.pathname)) {
    // Keep the whole address (e.g. a search, /student/courses?q=Physics) so sign-in returns there.
    const url = new URL('/login', req.url);
    url.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search);
    const res = NextResponse.redirect(url);
    res.cookies.delete(SESSION_HINT_COOKIE);
    return res;
  }
  const res = NextResponse.next();
  if (hasSession && !req.cookies.has(SESSION_HINT_COOKIE)) {
    res.cookies.set(SESSION_HINT_COOKIE, '1', { path: '/', sameSite: 'lax', secure: req.nextUrl.protocol === 'https:' });
  } else if (!hasSession && req.cookies.has(SESSION_HINT_COOKIE)) {
    res.cookies.delete(SESSION_HINT_COOKIE);
  }
  return res;
}

export const config = {
  // Every page, not API calls, Next's own files or static files.
  matcher: ['/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
