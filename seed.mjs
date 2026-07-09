import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import fs from 'fs';

// Read .env.local
const envFile = fs.readFileSync('.env.local', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.*)$/);
  if (match) env[match[1]] = match[2].trim();
});

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

// Since we cannot easily import TypeScript files into this raw ES module without setup,
// we'll implement a lightweight version of the data cleaning here or just insert raw data directly
// Actually, it's better to just seed the users, and then hit the API or just insert raw tasks.
// Let's seed users first.
async function seedUsers() {
  console.log('Seeding users...');
  const salt = await bcrypt.genSalt(10);
  const password_hash = await bcrypt.hash('password123', salt);

  const users = [
    { name: 'Admin User', email: 'admin@example.com', password_hash, role: 'admin' },
    { name: 'Manager User', email: 'manager@example.com', password_hash, role: 'manager' },
    { name: 'Member User', email: 'member@example.com', password_hash, role: 'member' }
  ];

  const { data, error } = await supabase.from('users').insert(users).select();
  if (error) {
    if (error.code === '42P01') {
      console.error('\nERROR: Tables do not exist in Supabase.');
      console.error('Please run the SQL in `supabase/schema.sql` in your Supabase SQL Editor first.\n');
      process.exit(1);
    }
    console.error('Error inserting users:', error);
  } else {
    console.log('Users seeded successfully:');
    data.forEach(u => console.log(` - ${u.email} (${u.role})`));
  }
}

async function run() {
  await seedUsers();
  console.log('\nUsers are seeded! You can now log in and click "Import Data" on the Board to import the 40 mock tasks.');
}

run();
