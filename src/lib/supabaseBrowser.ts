import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Browser client using anon key (for Realtime only)
// Should not be used for reading/writing business data.
export const supabaseBrowser = createClient(supabaseUrl, supabaseAnonKey);
