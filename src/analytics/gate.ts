import { GA_MEASUREMENT_ID } from "../config/site";
import { findPublicRoute } from "../seo/routes";

/**
 * Where analytics may run and what it may report. Only the marketing site (premuri.app, www): never the console or admin
 * hosts, never localhost. Only the public pages of src/seo/routes.ts: an address that is not one of them is never sent.
 */
export const ANALYTICS_HOSTS: readonly string[] = ["premuri.app", "www.premuri.app"];

/** Addresses that carry a token or a code, or belong to the console. Listed for the tests; `analyticsPath` already excludes them. */
export const PRIVATE_PREFIXES: readonly string[] = ["/card", "/ack", "/i", "/join", "/c", "/dpa", "/console", "/panel"];

const MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/;

/** The GA4 measurement ID, or null while src/config/site.ts holds none (or something that is not one). */
export const readMeasurementId = (raw: string = GA_MEASUREMENT_ID): string | null => (MEASUREMENT_ID.test(raw) ? raw : null);

export const isAnalyticsHost = (host: string): boolean => ANALYTICS_HOSTS.includes(host);

export const isPrivatePath = (pathname: string): boolean => PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

/**
 * The path reported for a page view: the address of a public page without its query string, hash or trailing slash.
 * Null for everything else, which is then not reported at all.
 */
export function analyticsPath(pathname: string): string | null {
  const path = pathname.split(/[?#]/)[0] ?? "";
  if (isPrivatePath(path)) return null;
  return findPublicRoute(path)?.path ?? null;
}
