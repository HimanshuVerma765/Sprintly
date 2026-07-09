import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { ok, fail, guard } from '@/lib/response';
import { cleanTasks } from '@/lib/clean';
import { currentUser } from '@/lib/auth';
import rawData from '@/data/tasks.json';

export const POST = guard(async () => {
  const user = await currentUser();
  if (!user || user.role === 'member') {
    return fail('Forbidden', 403);
  }

  const { cleaned, issuesFixed, tasksLoaded } = cleanTasks(rawData);

  // Use a transaction/RPC or just delete all and insert
  // Supabase REST API doesn't easily do transactions without RPC, 
  // but since we are server-side and it's a simple app, we can just delete all
  // Note: RLS is off, so we can delete all rows.
  
  // Wipe all tasks (cascades to comments and activity_log for those tasks)
  // We have to use something that matches all rows, e.g. neq id to '0'
  await supabase.from('tasks').delete().neq('id', '0');

  // Insert cleaned data
  if (cleaned.length > 0) {
    const { error } = await supabase.from('tasks').insert(
      cleaned.map(t => ({
        id: t.id,
        title: t.title,
        status: t.status,
        assignee: t.assignee,
        priority: t.priority,
        labels: t.labels,
        due_date: t.due_date,
        estimate_hours: t.estimate_hours,
        has_warning: t.has_warning,
        position: t.position,
        created_by: user.userId
      }))
    );
    if (error) {
       console.error('Import insert error:', error);
       return fail('Failed to insert tasks', 500);
    }
  }

  // Log activity (board level, no task_id)
  await supabase.from('activity_log').insert([{
    user_id: user.userId,
    action: 'imported'
  }]);

  // Optionally notify real-time clients via a stream or similar here later

  return ok({ issuesFixed, tasksLoaded });
});
