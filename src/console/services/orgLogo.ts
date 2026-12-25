import { readSupabaseUrl } from "../../config/publicEnv";
import { isLogoPath, LOGO_BUCKET, LOGO_MAX_BYTES, logoMimeOf, logoPublicUrl, newLogoPath } from "../lib/logoModel";
import { hasOnly, isRow, oneOf, run } from "./call";
import { orgError, toOrgError, type OrgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

const STATUSES = ["set", "removed", "unchanged"] as const;
const ANSWER_KEYS = ["status", "logo_path", "previous_path"] as const;
/** The address of a logo never changes its content. */
const CACHE_SECONDS = "31536000";

export interface LogoChange {
  status: (typeof STATUSES)[number];
  logoPath: string | null;
  /** The object the organisation pointed at before; null when there was none or the name is not a logo of this organisation. */
  previousPath: string | null;
}

/** `{status, logo_path, previous_path}` of `org_set_logo` (20270120000014). */
export function parseLogoChange(orgId: string, data: unknown): LogoChange | null {
  if (!isRow(data) || !hasOnly(data, ANSWER_KEYS)) return null;
  const status = oneOf(STATUSES, data.status);
  const logoPath = data.logo_path ?? null;
  if (!status || (logoPath !== null && !isLogoPath(orgId, logoPath))) return null;
  if ((status === "set" && logoPath === null) || (status === "removed" && logoPath !== null)) return null;
  const previous = data.previous_path;
  /* A name that is not a logo of this organisation is never deleted. */
  return { status, logoPath, previousPath: isLogoPath(orgId, previous) && previous !== logoPath ? previous : null };
}

const bucket = () => getSupabase().storage.from(LOGO_BUCKET);

/** Storage answers a refused row policy with 403 (as `status` or as `statusCode`). */
function isRefused(error: unknown): boolean {
  if (!isRow(error)) return false;
  return error.status === 403 || error.statusCode === "403" || error.statusCode === 403;
}

/** In a demo organisation the bucket policy refuses every upload: that is the demo message, not a missing right. */
const uploadError = (error: unknown, isDemo: boolean): OrgError => (isRefused(error) ? orgError(isDemo ? "ORG_DEMO_READ_ONLY" : "NOT_ALLOWED") : toOrgError(error));

/** An object nobody points at is harmless: a failed delete is ignored and never blocks. */
async function discard(path: string): Promise<void> {
  try {
    await bucket().remove([path]);
  } catch {
    /* Left behind on purpose. */
  }
}

/* The name is written out: the app's demo test (`__tests__/sql/orgDemoBlock.test.ts`) finds the console's writing RPCs by it. */
const setLogo = (orgId: string, path: string | null): Promise<OrgResult<LogoChange>> =>
  run(() => getSupabase().rpc("org_set_logo", { p_org_id: orgId, p_path: path }), (data) => parseLogoChange(orgId, data));

/**
 * Owner only (the bucket policy and the RPC decide). Order: upload the new object, point the organisation at it, delete
 * the old object. When the server refuses the RPC the new object is deleted again. When the answer never arrived or
 * cannot be read the organisation may already point at the new object, so it is left where it is.
 */
export async function uploadLogo(orgId: string, file: File, isDemo = false): Promise<OrgResult<LogoChange>> {
  const path = newLogoPath(orgId, crypto.randomUUID(), file.type);
  if (!path) return { ok: false, error: orgError("ORG_LOGO_PATH_INVALID") };
  try {
    const { error } = await bucket().upload(path, file, { contentType: file.type, upsert: false, cacheControl: CACHE_SECONDS });
    if (error) return { ok: false, error: uploadError(error, isDemo) };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
  const result = await setLogo(orgId, path);
  if (!result.ok) {
    if (result.error.dbCode) await discard(path);
    return result;
  }
  if (result.data.previousPath) await discard(result.data.previousPath);
  return result;
}

/** Clears the logo, then deletes the object it pointed at. */
export async function removeLogo(orgId: string): Promise<OrgResult<LogoChange>> {
  const result = await setLogo(orgId, null);
  if (result.ok && result.data.previousPath) await discard(result.data.previousPath);
  return result;
}

function toBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = "";
  for (let at = 0; at < bytes.length; at += CHUNK) binary += String.fromCharCode(...bytes.subarray(at, at + CHUNK));
  return btoa(binary);
}

/**
 * The logo as a `data:` address, read from its public address. The page's content policy shows pictures only from this
 * site and from `data:`, and a PDF embeds the bytes. Null when there is no project address or the picture cannot be read:
 * the caller then shows the view without a logo.
 */
export async function fetchLogoDataUrl(path: string): Promise<string | null> {
  const url = logoPublicUrl(readSupabaseUrl(), path);
  if (!url) return null;
  try {
    const answer = await fetch(url);
    if (!answer.ok) return null;
    const bytes = new Uint8Array(await answer.arrayBuffer());
    if (bytes.length === 0 || bytes.length > LOGO_MAX_BYTES) return null;
    return `data:${logoMimeOf(path)};base64,${toBase64(bytes)}`;
  } catch {
    return null;
  }
}
