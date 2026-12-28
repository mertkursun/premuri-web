import { isRow, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * Photos on care notes (CARE-HOME-API, `20270210000001`). The read writes a `view_group` audit row and opens the
 * files of that group for five minutes, so it is made on a click only. The files are read as data URLs (the page
 * policy allows no outside image source) and are never stored.
 */
export const PHOTO_BUCKET = "care-note-photos";

export interface PhotoNote {
  id: string;
  createdAt: string;
  authorName: string | null;
  content: string;
  paths: string[];
}
export interface PhotoState {
  isEnabled: boolean;
  canEdit: boolean;
}

export function parsePhotoState(data: unknown): PhotoState | null {
  if (!isRow(data) || typeof data.enabled !== "boolean") return null;
  return { isEnabled: data.enabled, canEdit: data.can_edit === true };
}

function parseNote(row: Row): PhotoNote | null {
  const id = str(row.id);
  const createdAt = str(row.created_at);
  if (!id || !createdAt || !Array.isArray(row.photos)) return null;
  const paths = row.photos.filter((path): path is string => typeof path === "string");
  return { id, createdAt, authorName: str(row.author_name), content: str(row.content) ?? "", paths };
}

/** `null` from the server (switch off) is an answer of its own. */
export function parsePhotoNotes(data: unknown): PhotoNote[] | "off" | null {
  if (data === null) return "off";
  return isRow(data) ? strict(data.notes, parseNote) : null;
}

export const fetchPhotoState = (orgId: string): Promise<OrgResult<PhotoState>> =>
  run(() => getSupabase().rpc("org_care_note_photo_state", { p_org_id: orgId }), parsePhotoState);

export const setCareNotePhotos = (orgId: string, isEnabled: boolean): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_set_care_note_photos", { p_org_id: orgId, p_enabled: isEnabled }), (data) => (isRow(data) ? true : null));

export const fetchPhotoNotes = (groupId: string): Promise<OrgResult<PhotoNote[] | "off">> =>
  run(() => getSupabase().rpc("console_care_note_photos", { p_group_id: groupId }), parsePhotoNotes);

const asDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Null when the file cannot be read (gone, never uploaded, or the five minutes are over). */
export async function downloadPhoto(path: string): Promise<string | null> {
  try {
    const { data, error } = await getSupabase().storage.from(PHOTO_BUCKET).download(path);
    return error || !data ? null : await asDataUrl(data);
  } catch {
    return null;
  }
}
