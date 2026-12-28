/// <reference types="vite/client" />

/** Build-time settings of the site and the enterprise console. All are public (the anon key is guarded by RLS). */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** `true` draws the demo links on the page for organisations (DESIGN-DEMO-ENTRY §6). */
  readonly VITE_ORG_DEMO_ENTRY?: string;
  /** The day map's tile provider; all three or none (see `components/schedule/map/constants.ts`). Default: OpenStreetMap. */
  readonly VITE_MAP_TILE_URL?: string;
  readonly VITE_MAP_TILE_PROVIDER?: string;
  readonly VITE_MAP_TILE_ATTRIBUTION?: string;
}
