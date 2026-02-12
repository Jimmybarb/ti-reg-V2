import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase environment variables!');
  console.error('VITE_SUPABASE_URL:', supabaseUrl ? 'SET' : 'MISSING');
  console.error('VITE_SUPABASE_ANON_KEY:', supabaseAnonKey ? 'SET' : 'MISSING');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);

export interface TimeEntry {
  id: string;
  date: string;
  time_type: 'norm' | 'drive' | 'overtime';
  start_time: string;
  end_time: string | null;
  duration_seconds: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyNote {
  id: string;
  date: string;
  network_number: string;
  note_text: string;
  created_at: string;
  updated_at: string;
}
