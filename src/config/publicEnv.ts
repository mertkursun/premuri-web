/**
 * Public build-time settings shared by the site and the console: the same variable names the console reads
 * (src/console/env.d.ts declares them). Nothing here is a secret. Read at call time, so a build without
 * configuration still renders.
 */
const ADDRESS = /^https?:\/\/[^\s/]+/;

/** The Supabase project address without a trailing slash, or null when the build has none. */
export function readSupabaseUrl(): string | null {
  const url: unknown = import.meta.env.VITE_SUPABASE_URL;
  if (typeof url !== "string" || !ADDRESS.test(url)) return null;
  return url.replace(/\/+$/, "");
}

/** Address of one public Edge Function, or null when the project address is not configured. */
export function edgeFunctionUrl(name: string): string | null {
  const base = readSupabaseUrl();
  return base ? `${base}/functions/v1/${name}` : null;
}

/**
 * Whether the site draws the "open the console demo" links: `VITE_ORG_DEMO_ENTRY` exactly `true`. Only the links depend on
 * it; the server's own switch decides whether the demo opens.
 */
export function isDemoEntryEnabled(): boolean {
  return import.meta.env.VITE_ORG_DEMO_ENTRY === "true";
}
