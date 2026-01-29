import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Routes that require authentication
const PROTECTED_ROUTES = ['/'];

// Routes that are always public
const PUBLIC_ROUTES = ['/signage', '/api/auth', '/api/signage'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public routes
  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Allow static files and Next.js internals
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Check if route is protected
  const isProtected = PROTECTED_ROUTES.some(
    (route) => pathname === route || (route !== '/' && pathname.startsWith(route))
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  // Check authentication by calling our auth API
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
    // Auth check failed, redirect to sign in
  }

  // Not authenticated - redirect to signage page (which has QR code login)
  const signageUrl = new URL('/signage', request.url);
  return NextResponse.redirect(signageUrl);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
