import { SITE_URL } from "../../config/site";

/**
 * The console has two homes: its own host (console.premuri.app, addresses without a prefix) and `/console` on the site.
 */
export const CONSOLE_HOST = "console.premuri.app";
export const SITE_HOSTS: readonly string[] = ["premuri.app", "www.premuri.app"];
/** Turn on only once the console host is live: the site then sends `/console/*` there. */
export const IS_CONSOLE_HOST_LIVE = false;

const PREFIX = "/console";

export const isConsoleHost = (host: string): boolean => host === CONSOLE_HOST;

export const consoleBaseFor = (host: string): "" | "/console" => (isConsoleHost(host) ? "" : PREFIX);

/** `/console/x` → `/x` (null when the path carries no prefix). */
export function withoutConsolePrefix(path: string): string | null {
  if (path === PREFIX || path === `${PREFIX}/`) return "/";
  return path.startsWith(`${PREFIX}/`) ? path.slice(PREFIX.length) : null;
}

/** Where the site sends a console address, or null when it serves the page itself. */
export function consoleHostTarget(host: string, path: string, isLive: boolean = IS_CONSOLE_HOST_LIVE): string | null {
  if (!isLive || !SITE_HOSTS.includes(host)) return null;
  const rest = withoutConsolePrefix(path);
  return rest === null ? null : `https://${CONSOLE_HOST}${rest}`;
}

export const currentHost = (): string => (typeof window === "undefined" ? "" : window.location.hostname);

/** A page of the marketing site as linked from the console: on the console host it needs the site's full address. */
export const siteHref = (path: string): string => (isConsoleHost(currentHost()) ? `${SITE_URL}${path}` : path);
