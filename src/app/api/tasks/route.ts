import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { ok, fail, guard } from '@/lib/response';
import { currentUser } from '@/lib/auth';
import { z } from 'zod';

export const GET = guard(async () => {
  const user = await currentUser();
  if (!user) {
    return fail('Unauthorized', 401);
  }

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('*')
    .order('position', { ascending: true });

  if (error) {
    return fail('Failed to fetch tasks', 500);
  }

  return ok(tasks);
});

const createSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  status: z.enum(['Backlog', 'In Progress', 'Review', 'Done']),
  assignee: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  labels: z.array(z.string()).default([]),
  due_date: z.string().nullable().optional(),
  estimate_hours: z.number().default(0)
});

export const POST = guard(async (req) => {
  const user = await currentUser();
  if (!user || user.role === 'member') {
    return fail('Forbidden', 403);
  }

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return fail('Invalid data', 400);
  }
  
  const data = parsed.data;

  if (data.status === 'In Progress' || data.status === 'Review') {
    const limit = data.status === 'In Progress' ? 5 : 3;
    const { count } = await supabase
      .from('tasks')
      .select('*', { count: 'exact', head: true })
      .eq('status', data.status);
      
    if (count !== null && count >= limit) {
      return fail(`WIP limit reached for ${data.status} (max ${limit})`, 409);
    }
  }

  const { data: maxPosData } = await supabase
    .from('tasks')
    .select('position')
    .eq('status', data.status)
    .order('position', { ascending: false })
    .limit(1)
    .single();
    
  const newPosition = maxPosData ? maxPosData.position + 1 : 0;
  const id = `T-${Date.now().toString().slice(-6)}`;

  const newTask = {
    id,
    ...data,
    position: newPosition,
    created_by: user.userId
  };

  const { error } = await supabase.from('tasks').insert([newTask]);
  if (error) return fail('Failed to create task', 500);
  
  await supabase.from('activity_log').insert([{
    task_id: id,
    user_id: user.userId,
    action: 'created'
  }]);

  if (data.assignee && data.assignee !== 'Unassigned') {
    await supabase.from('activity_log').insert([{
      task_id: id,
      user_id: user.userId,
      action: 'assigned',
      to_status: data.assignee
    }]);
  }

  return ok(newTask);
});
