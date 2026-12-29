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
