import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

// Define the routes that need protection
const protectedApiRoutes = [
  '/api/tasks',
  '/api/import',
  '/api/board',
  '/api/comments',
  '/api/stats',
  '/api/activity',
  '/api/users',
  '/api/stream'
];

const protectedPages = ['/board', '/dashboard'];

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  
  // Check if it's a protected route
  const isProtectedApi = protectedApiRoutes.some(route => path.startsWith(route));
  const isProtectedPage = protectedPages.some(route => path.startsWith(route));
  
  if (!isProtectedApi && !isProtectedPage) {
    return NextResponse.next();
  }
  
  const token = req.cookies.get('token')?.value;
  
  if (!token) {
    if (isProtectedApi) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', req.url));
  }
  
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fallback_secret_minimum_32_characters');
    await jwtVerify(token, secret);
    return NextResponse.next();
  } catch (error) {
    if (isProtectedApi) {
      return NextResponse.json({ ok: false, error: 'Invalid token' }, { status: 401 });
    }
    // Token is invalid/expired, redirect to login and clear it
    const response = NextResponse.redirect(new URL('/login', req.url));
    response.cookies.delete('token');
    return response;
  }
}

export const config = {
  matcher: [
    '/api/tasks/:path*',
    '/api/import/:path*',
    '/api/board/:path*',
    '/api/comments/:path*',
    '/api/stats/:path*',
    '/api/activity/:path*',
    '/api/users/:path*',
    '/api/stream/:path*',
    '/board/:path*',
    '/dashboard/:path*'
  ],
};
