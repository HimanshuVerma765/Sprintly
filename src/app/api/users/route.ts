import { supabase } from '@/lib/supabase';
import { ok, fail, guard } from '@/lib/response';
import { currentUser } from '@/lib/auth';

export const GET = guard(async () => {
  const user = await currentUser();
  if (!user) return fail('Unauthorized', 401);

  const { data: users, error } = await supabase
    .from('users')
    .select('id, name, avatar');

  if (error) return fail('Failed to fetch users', 500);

  return ok(users);
});
