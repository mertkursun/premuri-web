import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class AdminConfigError extends Error {
  constructor() {
    super("ADMIN_CONFIG_MISSING");
    this.name = "AdminConfigError";
  }
}

export function adminEnv(): { url: string; anonKey: string } {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new AdminConfigError();
  return { url, anonKey };
}

let client: SupabaseClient | null = null;

/** The panel's one client. The session is in sessionStorage: it dies with the tab (PRD §12). */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  const { url, anonKey } = adminEnv();
  client = createClient(url, anonKey, {
    auth: { storage: window.sessionStorage, storageKey: "pa.auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}
