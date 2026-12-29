export interface CustomCode { id: string; code: string; count: number; expiresOn: string | null; isActive: boolean }
export interface CodeBatch { id: string; count: number; createdAt: string | null; expiresOn: string | null; environment: string; isActive: boolean }
export interface Offer {
  id: string;
  name: string;
  mode: string;
  duration: string;
  periods: number;
  isActive: boolean;
  totalCodes: number;
  custom: CustomCode[];
  batches: CodeBatch[];
}
export interface OfferProduct { id: string; productId: string; name: string; offers: Offer[] }
export interface Catalog { isConfigured: boolean; products: OfferProduct[]; downloaded: string[] }

export const MAX_CODES = 25_000;

/** What the server accepts as a custom code. */
export const normalizeCode = (value: string): string => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 64);

export function parseCount(value: string): number | null {
  const count = /^\d{1,5}$/.test(value.trim()) ? Number(value) : 0;
  return count >= 1 && count <= MAX_CODES ? count : null;
}

export type OfferPurpose = { kind: "welcome" | "inviterNew" | "inviterActive"; order: number };

/** Offers of the "recommend Premuri" gift pool, told apart by the name they were given in App Store Connect. */
export function offerPurpose(name: string): OfferPurpose | null {
  if (name === "ref_welcome") return { kind: "welcome", order: 1 };
  const match = /^ref_(new|act_(?:plus|pro)[my])_(\d+)$/.exec(name);
  if (!match) return null;
  return { kind: match[1] === "new" ? "inviterNew" : "inviterActive", order: Number(match[2]) };
}
