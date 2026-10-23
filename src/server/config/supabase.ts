import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://mielxrntjqczvmssflet.supabase.co';
// Server can use either the SERVICE_ROLE_KEY (for full admin bypass of RLS) or the ANON_KEY
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

let serverSupabaseClient: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  serverSupabaseClient = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  console.log(`[Supabase Backend]: Initialized connection to ${supabaseUrl}`);
} else {
  console.info('[Supabase Backend]: No SUPABASE_ANON_KEY or SUPABASE_SERVICE_ROLE_KEY found in server environment. Backend using persistent SQLite engine.');
}

export const serverSupabase = serverSupabaseClient;
export const isServerSupabaseActive = Boolean(serverSupabaseClient);
