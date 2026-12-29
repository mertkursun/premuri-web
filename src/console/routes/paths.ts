import { consoleBaseFor, currentHost } from "./host";

/** Every console address (DESIGN-CONSOLE §0, §8.18). On its own host the console has no prefix; on the site it lives under /console. */
export const CONSOLE_BASE: string = consoleBaseFor(currentHost());
const CONSOLE_HOME = CONSOLE_BASE || "/";

export const PATHS = {
  home: CONSOLE_HOME,
  login: `${CONSOLE_BASE}/login`,
  mfa: `${CONSOLE_BASE}/login/mfa`,
  mfaSetup: `${CONSOLE_BASE}/login/mfa-setup`,
  backupCodes: `${CONSOLE_BASE}/login/backup-codes`,
  forgot: `${CONSOLE_BASE}/login/forgot`,
  reset: `${CONSOLE_BASE}/login/reset`,
  org: `${CONSOLE_BASE}/login/org`,
  invite: `${CONSOLE_BASE}/login/invite`,
  join: `${CONSOLE_BASE}/login/join`,
  confidentiality: `${CONSOLE_BASE}/login/confidentiality`,
  alerts: `${CONSOLE_BASE}/alerts`,
  patients: `${CONSOLE_BASE}/patients`,
  patientsNew: `${CONSOLE_BASE}/patients/new`,
  staff: `${CONSOLE_BASE}/staff`,
  staffAssign: `${CONSOLE_BASE}/staff/assign`,
  staffLoad: `${CONSOLE_BASE}/staff/load`,
  teams: `${CONSOLE_BASE}/teams`,
  schedule: `${CONSOLE_BASE}/schedule`,
  visits: `${CONSOLE_BASE}/visits`,
  reports: `${CONSOLE_BASE}/reports`,
  audit: `${CONSOLE_BASE}/audit`,
  settings: `${CONSOLE_BASE}/settings`,
  billing: `${CONSOLE_BASE}/billing`,
} as const;

/**
 * The public demo door (DESIGN-DEMO-ENTRY §6). Not one of `PATHS`: it is neither a login step nor a page of the shell, and no
 * role "opens" it.
 */
export const DEMO_ENTRY_PATH = `${CONSOLE_BASE}/demo`;

/** The site's page for organisations in the visitor's language (`/kurumsal` and `/enterprise` are the same page). */
export const enterpriseHref = (language: string): string => (language.startsWith("tr") ? "/kurumsal" : "/enterprise");

export const isConsolePath = (path: string): boolean => path === CONSOLE_BASE || path.startsWith(`${CONSOLE_BASE}/`);
export const isLoginPath = (path: string): boolean => path === PATHS.login || path.startsWith(`${PATHS.login}/`);

/** `/panel` and `/panel/…` → the same place under /console (null when the path is not a panel address). */
export function panelRedirect(path: string): string | null {
  if (path === "/panel" || path === "/panel/") return CONSOLE_HOME;
  if (path.startsWith("/panel/")) return `${CONSOLE_BASE}${path.slice("/panel".length)}`;
  return null;
}

/**
 * The `next` parameter, accepted only as an in-console path (no open redirect): it must start with /console, must not
 * be a login step or the demo door and must not carry a scheme, a protocol-relative prefix or a backslash.
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw) return PATHS.home;
  const isPlain = raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\") && !raw.includes(":");
  const path = raw.split(/[?#]/)[0] ?? "";
  if (!isPlain || !isConsolePath(path) || isLoginPath(path) || path === DEMO_ENTRY_PATH) return PATHS.home;
  return raw;
}

/** Builds `<path>?a=b` from the non-empty entries. */
export function withQuery(path: string, query: Readonly<Record<string, string | null | undefined>>): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
