import { createClient } from '@supabase/supabase-js';

// URL e chave pública (anon) do projeto ChequeBom no Supabase.
// A chave anon é pública por desenho: ela vai no código do app e é
// limitada pelas regras (RLS) do banco. Nunca coloque aqui a service_role.
const FALLBACK_URL = 'https://rluuqvwvvzborstybjnt.supabase.co';
const FALLBACK_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJsdXVxdnd2dnpib3JzdHliam50Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MTYzODMsImV4cCI6MjExMjA5MjM4M30.KdcjVTzidwjMJjUGenHYnxgMn__DyeJLNNiBryYzWZE';

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) || FALLBACK_URL;
export const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || FALLBACK_ANON_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
