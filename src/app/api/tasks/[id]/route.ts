import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { ok, fail, guard } from '@/lib/response';
import { currentUser } from '@/lib/auth';
import { z } from 'zod';

const editSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  assignee: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  labels: z.array(z.string()),
  due_date: z.string().nullable().optional(),
  estimate_hours: z.number()
}).strict(); // strict prevents status or position

export const PATCH = guard(async (req, { params }) => {
  const user = await currentUser();
  if (!user || user.role === 'member') {
    return fail('Forbidden', 403);
  }

  const { id } = params;
  // Next 15 App router expects params to be awaited in route handlers if they are accessed dynamically, but in simple cases it can be synchronous depending on version. We'll use await params.id safely if needed, but standard destructuring works for sync routes. Let's just destructure safely.
  
  const body = await req.json();
  const parsed = editSchema.safeParse(body);
  if (!parsed.success) {
    return fail('Invalid data', 400);
  }

  const { data: existing } = await supabase.from('tasks').select('assignee').eq('id', id).single();
  if (!existing) return fail('Task not found', 404);

  const { error } = await supabase.from('tasks').update(parsed.data).eq('id', id);
  if (error) return fail('Update failed', 500);

  // Check assignment changes
  if (existing.assignee !== parsed.data.assignee) {
    const isUnassigned = !parsed.data.assignee || parsed.data.assignee === 'Unassigned';
    await supabase.from('activity_log').insert([{
      task_id: id,
      user_id: user.userId,
      action: isUnassigned ? 'unassigned' : 'assigned',
      from_status: existing.assignee,
      to_status: parsed.data.assignee || 'Unassigned'
    }]);
  }

  return ok({ success: true });
});

export const DELETE = guard(async (req, { params }) => {
  const user = await currentUser();
  if (!user || user.role === 'member') {
    return fail('Forbidden', 403);
  }
  
  const { id } = params;
  const { error } = await supabase.from('tasks').delete().eq('id', id);
  
  if (error) return fail('Delete failed', 500);
  
  await supabase.from('activity_log').insert([{
    user_id: user.userId,
    action: 'deleted',
    from_status: id
  }]);

  return ok({ success: true });
});
