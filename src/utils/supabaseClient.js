import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://ljqtrzbqweuttlmczufv.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_3r3zaZHfiOzKi9Y8vnZvNQ_8IqYm44t';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});
