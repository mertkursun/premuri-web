/// <reference types="vite/client" />

/** Build-time settings of the site and the enterprise console. All are public (the anon key is guarded by RLS). */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** `true` draws the demo links on the page for organisations (DESIGN-DEMO-ENTRY §6). */
  readonly VITE_ORG_DEMO_ENTRY?: string;
}
