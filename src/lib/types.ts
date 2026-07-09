export type Role = 'admin' | 'manager' | 'member';

export interface JwtPayload {
  userId: string;
  role: Role;
  name: string;
}

export type ApiResponse<T = any> = 
  | { ok: true; data: T }
  | { ok: false; error: string };
