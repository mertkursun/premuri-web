import { edgeFunctionUrl } from "../../config/publicEnv";
import { isConsoleRole, ORG_ROLES, type OrgRole } from "../types/org";
import { toOrgError } from "./errors";
import type { JoinedOrg } from "./invites";
import type { OrgResult } from "./orgSession";
import { isRow, oneOf, str } from "./call";
import { getSupabase } from "./supabase";

/**
 * The link of an invitation e-mail (`/console/login/join#t=…`). The public `org-invite-join` function says who invited
 * whom and opens a NEW account; the membership itself is given to the signed-in account after its second step.
 */
export const JOIN_FUNCTION = "org-invite-join";
const JOIN_TIMEOUT_MS = 20_000;
const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const STORAGE_KEY = "pc.join";

/** Kept beside sessionStorage, which can be closed (private mode). */
let memory: string | null = null;

/** The link the visitor is following in this tab, or null. */
export function pendingJoin(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function forgetJoin(): void {
  memory = null;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* Nothing was kept. */
  }
}

/** Moves the token from the address (and so from the browser history) into this tab, then answers the pending one. */
export function takeJoinToken(): string | null {
  const { hash, pathname, search } = window.location;
  if (hash.startsWith("#t=")) {
    const token = hash.slice(3);
    window.history.replaceState(window.history.state, "", pathname + search);
    forgetJoin();
    if (!LINK_TOKEN.test(token)) return null;
    memory = token;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, token);
    } catch {
      /* `memory` holds it until the page is closed. */
    }
  }
  return pendingJoin();
}

export interface OpenInvite { orgName: string; role: OrgRole; email: string; hasAccount: boolean }
export type JoinLookup = ({ status: "open" } & OpenInvite) | { status: "used" | "expired" | "invalid" };
export type JoinFailure = "notOpen" | "accountExists" | "weakPassword" | "tooMany" | "unavailable";

const FAILURES: Record<string, JoinFailure> = {
  INVITE_NOT_OPEN: "notOpen",
  ACCOUNT_EXISTS: "accountExists",
  WEAK_PASSWORD: "weakPassword",
  TOO_MANY_ATTEMPTS: "tooMany",
};
type Reply = { ok: true; body: Record<string, unknown> } | { ok: false; failure: JoinFailure };

async function send(payload: Record<string, unknown>): Promise<Reply> {
  const url = edgeFunctionUrl(JOIN_FUNCTION);
  if (!url) return { ok: false, failure: "unavailable" };
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal: AbortSignal.timeout(JOIN_TIMEOUT_MS),
    });
    const body: unknown = await response.json();
    if (!isRow(body)) return { ok: false, failure: "unavailable" };
    if (response.ok) return { ok: true, body };
    return { ok: false, failure: FAILURES[String(body.error)] ?? "unavailable" };
  } catch {
    return { ok: false, failure: "unavailable" };
  }
}

export async function lookupJoin(token: string): Promise<JoinLookup | JoinFailure> {
  const reply = await send({ action: "lookup", token });
  if (!reply.ok) return reply.failure;
  const { body } = reply;
  const closed = oneOf(["used", "expired", "invalid"] as const, body.status);
  if (closed) return { status: closed };
  const role = oneOf(ORG_ROLES, body.role);
  const orgName = str(body.orgName);
  const email = str(body.email);
  if (body.status !== "open" || !role || !isConsoleRole(role) || !orgName || !email) return "unavailable";
  return { status: "open", orgName, email, role, hasAccount: body.hasAccount === true };
}

/** Opens the account of the invited address; null = done. The visitor then signs in with the password just chosen. */
export async function registerJoin(input: { token: string; fullName: string; password: string }): Promise<JoinFailure | null> {
  const reply = await send({ action: "register", ...input, acceptsTerms: true });
  return reply.ok ? null : reply.failure;
}

/** Repeating it is safe: the server gives the same person the same answer. */
export async function acceptJoin(token: string): Promise<OrgResult<JoinedOrg>> {
  try {
    const { data, error } = await getSupabase().rpc("accept_org_invite_link", { p_token: token });
    if (error) return { ok: false, error: toOrgError(error) };
    const row = isRow(data) ? data : {};
    const orgId = str(row.org_id);
    const role = oneOf(ORG_ROLES, row.role);
    if (!orgId || !role) return { ok: false, error: toOrgError(null) };
    return { ok: true, data: { orgId, role, orgName: str(row.org_name) } };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}
