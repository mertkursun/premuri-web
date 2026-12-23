/// <reference types="vite/client" />

/** Build-time settings of the enterprise console. Both are public (the anon key is guarded by RLS). */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
