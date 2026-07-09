import { supabase } from '@/lib/supabase';
import { ok, fail, guard } from '@/lib/response';
import { currentUser } from '@/lib/auth';

// This is practically the same as /api/import in functionality
// In a real app we might store the last uploaded JSON. 
// For this spec, we will just re-import from tasks.json.
export const POST = guard(async () => {
  const user = await currentUser();
  if (!user || user.role === 'member') {
    return fail('Forbidden', 403);
  }

  // Just fetch /api/import internally or duplicate logic
  // For simplicity, we can fetch from localhost if we knew the port,
  // but it's easier to just call the same logic.
  
  // We'll let the client just call /api/import since it wipes and replaces.
  // But spec wants POST /api/board/reset. We can import the same clean logic.
  
  const { cleanTasks } = await import('@/lib/clean');
  const rawData = await import('@/data/tasks.json');
  
  const { cleaned } = cleanTasks(rawData.default);
  
  await supabase.from('tasks').delete().neq('id', '0');
  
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
    if (error) return fail('Reset failed', 500);
  }
  
  await supabase.from('activity_log').insert([{
    user_id: user.userId,
    action: 'reset'
  }]);

  return ok({ success: true });
});
