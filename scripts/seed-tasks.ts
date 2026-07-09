import { supabase } from '../src/lib/supabase';
import { cleanTasks } from '../src/lib/clean';
import rawData from '../src/data/tasks.json';

async function run() {
  console.log('Fetching admin user...');
  const { data: admin } = await supabase
    .from('users')
    .select('id')
    .eq('role', 'admin')
    .single();

  if (!admin) {
    console.error('No admin user found. Seed users first.');
    process.exit(1);
  }

  console.log('Cleaning tasks data...');
  // Type assertion since TS might complain about JSON import types if not set up correctly
  const { cleaned, issuesFixed, tasksLoaded } = cleanTasks(rawData as any);

  console.log(`Issues fixed: ${issuesFixed}, Tasks loaded: ${tasksLoaded}`);

  console.log('Wiping existing tasks...');
  await supabase.from('tasks').delete().neq('id', '0');

  console.log('Inserting cleaned tasks...');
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
        created_by: admin.id
      }))
    );
    if (error) {
       console.error('Insert error:', error);
       process.exit(1);
    }
  }

  console.log('Tasks inserted successfully!');
}

run();
