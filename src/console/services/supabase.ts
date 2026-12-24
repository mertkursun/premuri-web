import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sessionFetch } from "./inFlight";

/** Thrown when the build carries no Supabase URL or anon key (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY). */
export class ConsoleConfigError extends Error {
  constructor() {
    super("CONSOLE_CONFIG_MISSING");
    this.name = "ConsoleConfigError";
  }
}

let client: SupabaseClient | null = null;

/**
 * The one Supabase client of the console. The session lives in sessionStorage (PRD §13): it dies with the tab,
 * is never shared with other tabs and never outlives the browser session. Created on first use so that a build
 * without configuration still renders the login page.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (typeof url !== "string" || url === "" || typeof anonKey !== "string" || anonKey === "") throw new ConsoleConfigError();
  client = createClient(url, anonKey, {
    global: { fetch: sessionFetch },
    auth: {
      storage: window.sessionStorage,
      storageKey: "pc.auth",
      persistSession: true,
      autoRefreshToken: true,
      /* Password recovery links land on /console/login/reset with the tokens in the fragment. PKCE would keep its verifier in
         sessionStorage, which a link opened in a new tab cannot see. */
      detectSessionInUrl: true,
      flowType: "implicit",
      experimental: { recoveryCodes: true },
    },
  });
  return client;
}
