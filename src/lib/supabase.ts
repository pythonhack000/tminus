import { createClient } from '@supabase/supabase-js';
import { forget } from '../life/kept';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !anonKey) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set');

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' },
});

// Both pages share the session, so signing out on either one takes the life app's copy of his data away.
supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') forget(); });
