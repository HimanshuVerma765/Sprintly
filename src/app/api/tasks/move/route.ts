import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { ok, fail, guard } from '@/lib/response';
import { currentUser } from '@/lib/auth';
import { z } from 'zod';

const moveSchema = z.object({
  id: z.string(),
  status: z.enum(['Backlog', 'In Progress', 'Review', 'Done']),
  position: z.number()
});

export const PATCH = guard(async (req) => {
  const user = await currentUser();
  if (!user) return fail('Unauthorized', 401);

  const body = await req.json();
  const parsed = moveSchema.safeParse(body);
  if (!parsed.success) return fail('Invalid data', 400);

  const { id, status: newStatus, position: newPosition } = parsed.data;

  const { data: current } = await supabase.from('tasks').select('*').eq('id', id).single();
  if (!current) return fail('Task not found', 404);

  const oldStatus = current.status;
  
  // Role checks
  if (user.role === 'member') {
    if (oldStatus !== newStatus && (oldStatus === 'Done' || newStatus === 'Done')) {
      return fail('Members cannot move tasks into or out of Done', 403);
    }
  }

  // WIP checks
  if (oldStatus !== newStatus && (newStatus === 'In Progress' || newStatus === 'Review')) {
    const limit = newStatus === 'In Progress' ? 5 : 3;
    const { count } = await supabase
      .from('tasks')
      .select('*', { count: 'exact', head: true })
      .eq('status', newStatus);
      
    if (count !== null && count >= limit) {
      return fail(`WIP limit reached for ${newStatus} (max ${limit})`, 409);
    }
  }

  // Update task
  const { error } = await supabase.from('tasks').update({
    status: newStatus,
    position: newPosition,
    updated_at: new Date().toISOString(),
    completed_date: newStatus === 'Done' && oldStatus !== 'Done' ? new Date().toISOString() : 
                   (newStatus !== 'Done' ? null : current.completed_date)
  }).eq('id', id);

  if (error) return fail('Update failed', 500);
  
  // Reindex target column
  const { data: colTasks } = await supabase
    .from('tasks')
    .select('id, position')
    .eq('status', newStatus)
    .order('position', { ascending: true });
    
  if (colTasks) {
    let offset = 0;
    for (let i = 0; i < colTasks.length; i++) {
      if (colTasks[i].id === id) continue; 
      if (offset === newPosition) offset++; 
      if (colTasks[i].position !== offset) {
         await supabase.from('tasks').update({ position: offset }).eq('id', colTasks[i].id);
      }
      offset++;
    }
  }

  // Log activity
  await supabase.from('activity_log').insert([{
    task_id: id,
    user_id: user.userId,
    action: oldStatus === newStatus ? 'reordered' : 'moved',
    from_status: oldStatus,
    to_status: newStatus
  }]);

  return ok({ success: true });
});
