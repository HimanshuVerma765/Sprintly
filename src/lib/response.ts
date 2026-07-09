import { NextResponse } from 'next/server';
import { ApiResponse } from './types';

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data } as ApiResponse<T>, { status });
}

export function fail(error: string, status = 400) {
  return NextResponse.json({ ok: false, error } as ApiResponse<never>, { status });
}

// Helper to wrap API routes with standard error handling
export function guard(handler: (req: Request, ...args: any[]) => Promise<NextResponse>) {
  return async (req: Request, ...args: any[]) => {
    try {
      return await handler(req, ...args);
    } catch (err) {
      console.error(err);
      return fail('Internal Server Error', 500);
    }
  };
}
