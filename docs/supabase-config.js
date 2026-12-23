// NovaKeno Supabase Public Client Configuration
// ONLY the public project URL and public anon/publishable key belong here.
// Row Level Security (RLS) protects every table; NEVER place service_role key in client code.

export const SUPABASE_URL = (
  (typeof window !== 'undefined' && window.__NOVAKENO_SUPABASE_URL__) ||
  'https://gmwpcktgbmimtkhkllka.supabase.co'
).trim().replace(/\/+$/, '');

// Public Supabase `anon` key (safe for browser/client code — every table is protected by PostgreSQL RLS).
// NEVER put `sb_secret_...` or `service_role` keys here!
export const SUPABASE_ANON_KEY = (
  (typeof window !== 'undefined' && window.__NOVAKENO_SUPABASE_ANON_KEY__) ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdtd3Bja3RnYm1pbXRraGtsbGthIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NzcwMjIsImV4cCI6MjExMzU1MzAyMn0.nn25ibWuVdy15aUWXU9-uMh_v4YAI1pavnLrf8YGhlA'
).trim();

export const BOOTSTRAP_ADMIN_EMAIL = 'rayanitawfiq@gmail.com';
export const USERNAME_SYNTHETIC_DOMAIN = 'novakeno.app';

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL.startsWith('https://') &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')
  );
}
