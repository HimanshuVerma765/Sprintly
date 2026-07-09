import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { supabase } from '@/lib/supabase';
import { signToken } from '@/lib/jwt';
import { ok, fail, guard } from '@/lib/response';
import { cookies } from 'next/headers';

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const POST = guard(async (req) => {
  const body = await req.json();
  const parsed = signupSchema.safeParse(body);
  
  if (!parsed.success) {
    return fail(parsed.error.errors[0].message, 400);
  }
  
  const { name, email, password } = parsed.data;
  
  // Check if user exists
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .single();
    
  if (existingUser) {
    return fail('Email already in use', 400);
  }
  
  // Hash password
  const salt = await bcrypt.genSalt(10);
  const password_hash = await bcrypt.hash(password, salt);
  
  // Insert user
  const { data: user, error } = await supabase
    .from('users')
    .insert([{
      name,
      email,
      password_hash,
      role: 'member' // Force member
    }])
    .select()
    .single();
    
  if (error || !user) {
    console.error('Insert error:', error);
    return fail('Failed to create user', 500);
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
