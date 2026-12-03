/**
 * Legal identity of the data controller. Change here only; every legal page reads this file.
 * Values in square brackets are PLACEHOLDERS: the build prints a warning while any remain
 * (see vite.config.ts) and the pages highlight them. Open items: docs/LEGAL-OPEN-ITEMS.md.
 */
export const LEGAL = {
  company: "[ŞİRKET UNVANI]",
  address: "[ŞİRKET ADRESİ]",
  mersis: "[MERSİS NO]",
  verbis: "[VERBİS KAYIT DURUMU]",
  kep: "[KEP ADRESİ]",
  email: "[İLETİŞİM E-POSTASI]",
  governingLaw: "[YETKİLİ MAHKEME / UYGULANACAK HUKUK]",
  transferMechanism: "[YURT DIŞI AKTARIM MEKANİZMASI]",
  affiliateRetention: "[GOMARKETME SAKLAMA SÜRESİ]",
} as const;

export type LegalKey = keyof typeof LEGAL;

export const isPlaceholder = (value: string): boolean => value.startsWith("[");
