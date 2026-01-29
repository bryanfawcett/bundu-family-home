import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Subdomain configuration
const SIGNAGE_HOSTS = ['home.bundu.family', 'localhost:3123'];
const PORTFOLIO_HOSTS = ['portfolio.bundu.family'];

// Public routes that don't require authentication
const PUBLIC_ROUTES = ['/login', '/authenticate', '/api/auth', '/setup'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get('host') || '';

  // Allow static files and Next.js internals
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Allow all API routes
  if (pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  // Allow public auth routes
  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Check for Stytch session cookie
  const stytchSession = request.cookies.get('stytch_session')?.value;
  const isAuthenticated = !!stytchSession;

  // Signage subdomain (home.bundu.family)
  if (SIGNAGE_HOSTS.some((h) => host.includes(h.split(':')[0]))) {
    // Redirect root to /signage on the signage subdomain
    if (pathname === '/') {
      return NextResponse.rewrite(new URL('/signage', request.url));
    }
    // Allow /signage routes (signage works without auth, widgets may be limited)
    if (pathname.startsWith('/signage')) {
      return NextResponse.next();
    }
    // Block portfolio access on signage subdomain
    return NextResponse.rewrite(new URL('/signage', request.url));
  }

  // Portfolio subdomain (portfolio.bundu.family)
  if (PORTFOLIO_HOSTS.some((h) => host.includes(h))) {
    // Block /signage on portfolio subdomain - redirect to home subdomain
    if (pathname.startsWith('/signage')) {
      return NextResponse.redirect(new URL('https://home.bundu.family/'));
    }

    // Check Stytch authentication for portfolio
    if (!isAuthenticated) {
      // Not authenticated - redirect to login
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // Default: check auth for protected routes
  // Root and portfolio pages require auth
  if (pathname === '/' || pathname.startsWith('/portfolio')) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
