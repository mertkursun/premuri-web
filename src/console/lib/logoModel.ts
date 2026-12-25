/**
 * Logo of an organisation (gap plan G57, DESIGN-CONSOLE §14.13). The values mirror migration 20270120000014 and
 * `supabase/functions/_shared/orgLogoCore.ts` of the app: bucket settings, object name `<org_id>/<uuid>.png|jpg`.
 * Pure: no client, no React.
 */
export const LOGO_BUCKET = "org-logos";
/** 512 KB; Storage refuses a larger upload (bucket setting). */
export const LOGO_MAX_BYTES = 524288;
/** The server cannot read pixels: the width is checked here, before the upload. */
export const LOGO_MIN_WIDTH_PX = 480;
/** No SVG: it can carry script. */
export const LOGO_MIME_TYPES = ["image/png", "image/jpeg"] as const;
export type LogoMimeType = (typeof LOGO_MIME_TYPES)[number];
export const LOGO_ACCEPT = LOGO_MIME_TYPES.join(",");

const EXTENSION: Readonly<Record<LogoMimeType, "png" | "jpg">> = { "image/png": "png", "image/jpeg": "jpg" };
/** First bytes of a real file of each type; the browser's `type` only repeats the file name's ending. */
const SIGNATURE: Readonly<Record<LogoMimeType, readonly number[]>> = { "image/png": [0x89, 0x50, 0x4e, 0x47], "image/jpeg": [0xff, 0xd8, 0xff] };
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const OBJECT_NAME = new RegExp(`^${UUID}\\.(png|jpg)$`);
const UUID_ONLY = new RegExp(`^${UUID}$`);

export type LogoProblem = "type" | "size" | "unreadable" | "small";
export interface ImageSize { width: number; height: number }
/** Decodes the picture; null when the browser cannot read it. */
export type MeasureImage = (file: Blob) => Promise<ImageSize | null>;

export const isLogoMimeType = (value: unknown): value is LogoMimeType => typeof value === "string" && (LOGO_MIME_TYPES as readonly string[]).includes(value);

/** Decodes without an `<img>`: the page's content policy allows no `blob:` picture. */
export const measureImage: MeasureImage = async (file) => {
  if (typeof createImageBitmap !== "function") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size.width > 0 && size.height > 0 ? size : null;
  } catch {
    return null;
  }
};

async function hasSignature(file: Blob, type: LogoMimeType): Promise<boolean> {
  const expected = SIGNATURE[type];
  try {
    const head = new Uint8Array(await file.slice(0, expected.length).arrayBuffer());
    return expected.every((byte, index) => head[index] === byte);
  } catch {
    return false;
  }
}

/** What stops this file from being a logo, or null. Cheap checks first; the picture is decoded last. */
export async function checkLogoFile(file: File, measure: MeasureImage = measureImage): Promise<LogoProblem | null> {
  if (!isLogoMimeType(file.type)) return "type";
  if (file.size > LOGO_MAX_BYTES) return "size";
  if (file.size <= 0) return "unreadable";
  if (!(await hasSignature(file, file.type))) return "type";
  const size = await measure(file);
  if (!size) return "unreadable";
  return size.width < LOGO_MIN_WIDTH_PX ? "small" : null;
}

/** True when `path` is a logo object inside the folder of this organisation (what `org_set_logo` accepts). */
export function isLogoPath(orgId: string, path: unknown): path is string {
  if (typeof path !== "string" || orgId === "" || !path.startsWith(`${orgId}/`)) return false;
  return OBJECT_NAME.test(path.slice(orgId.length + 1));
}

/** Object name of a new logo; `objectId` is a fresh random uuid for every upload, so an address is never reused. */
export function newLogoPath(orgId: string, objectId: string, type: unknown): string | null {
  if (orgId === "" || !UUID_ONLY.test(objectId) || !isLogoMimeType(type)) return null;
  return `${orgId}/${objectId}.${EXTENSION[type]}`;
}

export const logoMimeOf = (path: string): LogoMimeType => (path.endsWith(".png") ? "image/png" : "image/jpeg");

/** Public address of a stored logo (the bucket is public by address); null without a project address. */
export function logoPublicUrl(supabaseUrl: string | null, path: string): string | null {
  const base = supabaseUrl?.replace(/\/+$/, "") ?? "";
  return base === "" ? null : `${base}/storage/v1/object/public/${LOGO_BUCKET}/${path}`;
}
