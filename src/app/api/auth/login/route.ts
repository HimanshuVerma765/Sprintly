import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { supabase } from '@/lib/supabase';
import { signToken } from '@/lib/jwt';
import { ok, fail, guard } from '@/lib/response';
import { cookies } from 'next/headers';

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const POST = guard(async (req) => {
  const body = await req.json();
  const parsed = loginSchema.safeParse(body);
  
  if (!parsed.success) {
    return fail(parsed.error.errors[0].message, 400);
  }
  
  const { email, password } = parsed.data;
  
  // Find user
  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .single();
    
  if (!user) {
    return fail('Invalid email or password', 401);
  }
  
  // Check password
  const isValid = await bcrypt.compare(password, user.password_hash);
  if (!isValid) {
    return fail('Invalid email or password', 401);
  }
  
  // Sign JWT
  const token = await signToken({
    userId: user.id,
    role: user.role,
    name: user.name
  });
  
  // Set cookie
  const cookieStore = await cookies();
  cookieStore.set('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 2 * 60 * 60, // 2 hours
    path: '/'
  });
  
  return ok({ id: user.id, name: user.name, role: user.role, email: user.email });
});
