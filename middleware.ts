import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Subdomain configuration
const SIGNAGE_HOSTS = ['home.bundu.family', 'localhost:3123'];
const PORTFOLIO_HOSTS = ['portfolio.bundu.family'];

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

  // Signage subdomain (home.bundu.family)
  if (SIGNAGE_HOSTS.some((h) => host.includes(h.split(':')[0]))) {
    // Redirect root to /signage on the signage subdomain
    if (pathname === '/') {
      return NextResponse.rewrite(new URL('/signage', request.url));
    }
    // Allow /signage routes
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

    // Check authentication for portfolio
    try {
      const authUrl = new URL('/api/auth/google/token', request.url);
      const authResponse = await fetch(authUrl, {
        headers: {
          cookie: request.headers.get('cookie') || '',
        },
      });

      if (authResponse.ok) {
        const data = await authResponse.json();
        if (data.authenticated) {
          return NextResponse.next();
        }
      }
    } catch {
      // Auth check failed
    }

    // Not authenticated - redirect to signage subdomain for login
    return NextResponse.redirect(new URL('https://home.bundu.family/'));
  }

  // Default: allow access (for development/other hosts)
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
