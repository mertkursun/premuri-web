import type { ImportKind } from "../../services/importContract";

/**
 * Tells the server "this file again" without telling it the file: SHA-256 over the bytes, the sheet, the kind and the
 * facility. Lengths are written in front, so no two different sets of parts can look alike.
 */
export async function fingerprintOf(bytes: Uint8Array, sheet: string, kind: ImportKind, facilityId: string | null): Promise<string> {
  const labels = new TextEncoder().encode(JSON.stringify([bytes.length, sheet, kind, facilityId]));
  const all = new Uint8Array(labels.length + bytes.length);
  all.set(labels);
  all.set(bytes, labels.length);
  const digest = await crypto.subtle.digest("SHA-256", all);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
