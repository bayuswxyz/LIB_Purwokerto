import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveSupabaseEnv } from './supabaseMappers';

const runtimeEnv =
  typeof import.meta !== 'undefined'
    ? ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {})
    : {};

const { url, key, configured } = resolveSupabaseEnv(runtimeEnv);

export const APP_SETTINGS_ROW_ID = 'default';
export const isSupabaseConfigured = configured;

export const supabase: SupabaseClient | null = configured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;
