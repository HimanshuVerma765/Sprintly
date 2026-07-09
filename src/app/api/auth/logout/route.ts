import { ok, guard } from '@/lib/response';
import { cookies } from 'next/headers';

export const POST = guard(async () => {
  const cookieStore = await cookies();
  cookieStore.delete('token');
  return ok({ success: true });
});
