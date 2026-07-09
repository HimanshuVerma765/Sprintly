import { SignJWT, jwtVerify } from 'jose';
import { JwtPayload } from './types';

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fallback_secret_minimum_32_characters');

export async function signToken(payload: JwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('2h')
    .sign(secret);
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as JwtPayload;
  } catch (err) {
    return null;
  }
}
