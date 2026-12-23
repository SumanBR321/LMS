import { NextResponse, type NextRequest } from 'next/server';

/**
 * Sends visitors without a session to the login page before anything renders. This is a shortcut,
 * not the security check: the API verifies the session and role on every request for data.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const accessToken = request.cookies.get('access_token')?.value;

  // The access token lasts 15 minutes. csrf_token lasts as long as the session, so with only that
  // cookie the browser can still renew the session.
  if (!accessToken && !request.cookies.has('csrf_token')) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', pathname + search);
    return NextResponse.redirect(login);
  }

  if (accessToken && /^\/admin(\/|$)/.test(pathname)) {
    const role = readRole(accessToken);
    if (role && role !== 'admin') return NextResponse.redirect(new URL('/forbidden', request.url));
  }

  return NextResponse.next();
}

/** Reads the role without verifying the signature, so use it only to choose which page to show. */
function readRole(token: string): string | undefined {
  try {
    const payload = token.split('.')[1] ?? '';
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return (JSON.parse(json) as { role?: string }).role;
  } catch {
    return undefined;
  }
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/assessments/:path*',
    '/assignments/:path*',
    '/certificates/:path*',
    '/change-password',
    '/checkout/:path*',
    '/dashboard/:path*',
    '/learn/:path*',
    '/live-sessions/:path*',
    '/my-courses/:path*',
    '/notifications/:path*',
    '/orders/:path*',
    '/profile/:path*',
    '/progress/:path*',
    '/resources/:path*',
    '/settings/:path*',
    '/two-factor',
  ],
};
