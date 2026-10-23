import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Supabase Project credentials for AI MakeupMatch
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://mielxrntjqczvmssflet.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

let supabaseInstance: SupabaseClient | null = null;

if (supabaseUrl && supabaseAnonKey) {
  supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
} else {
  console.info('[Supabase Frontend]: VITE_SUPABASE_ANON_KEY not yet detected in environment. Operating in hybrid mode with local Express API.');
}

export const supabase = supabaseInstance;
export const isSupabaseConfigured = Boolean(supabaseInstance);
