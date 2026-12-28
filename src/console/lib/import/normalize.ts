import type { ServiceType, UnitKind } from "../../types/facility";

/** Text rules of the list import (CONSOLE-IMPORT-PLAN §4). Pure; no field knows about another here. */

const SPACES = /[\t\n\r\u00A0\u2000-\u200A\u2028\u2029\u202F\u3000]/g;
/** Same text as `org_import_text`: composed letters, no invisible marks, one space between words. */
export function cleanText(text: string): string {
  return text.normalize("NFC").replace(SPACES, " ").replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/ +/g, " ").trim();
}

/** Letters lose their marks, `İ I ı` all become `i`, then lower case. Spaces and punctuation stay. */
const foldLetters = (text: string): string => text.normalize("NFKD").replace(/[\u0300-\u036F]/g, "").toLowerCase().replace(/ı/g, "i");

/** The comparison key of names and headers, the same as SQL's `org_import_fold` (shared examples: `importText.json`). */
export const importFold = (text: string): string => foldLetters(text).replace(/[^\p{L}\p{N}]/gu, "");
/** Units, rooms, beds and file numbers keep their punctuation, as in `org_import_key`: room "1-2" is not room "12". */
export const placeKey = (text: string): string => foldLetters(cleanText(text));
/** Words of a header: "HastaAdı / Soyadı" → hasta, adi, soyadi. */
export const words = (text: string): string[] => foldLetters(text.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const TCKN = /(?<![\d+])[1-9]\d{10}(?!\d)/g;
function isTckn(text: string): boolean {
  const d = [...text].map(Number);
  const sum = (indexes: readonly number[]) => indexes.reduce((total, index) => total + (d[index] ?? 0), 0);
  const tenth = (((sum([0, 2, 4, 6, 8]) * 7 - sum([1, 3, 5, 7])) % 10) + 10) % 10;
  return tenth === d[9] && sum([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) % 10 === d[10];
}
/** A Turkish identity number anywhere in the text, or the whole text without its spaces, dots and dashes. */
export function hasNationalId(text: string): boolean {
  const plain = text.normalize("NFKC");
  const joined = plain.replace(/[ .-]/g, "");
  return [...(plain.match(TCKN) ?? []), ...(/^[1-9]\d{10}$/.test(joined) ? [joined] : [])].some(isTckn);
}

/** The phone rule of `org_import_phone`, line by line. E.164, or null; only a Turkish organisation may omit the country code. */
export function toPhone(text: string, country: string): string | null {
  const n = text.normalize("NFKC").replace(/[ ()./-]/g, "").replace(/^00/, "+");
  if (/^\+[1-9]\d{6,14}$/.test(n) && (!n.startsWith("+90") || /^\+90\d{10}$/.test(n))) return n;
  if (country !== "TR") return null;
  if (/^0[1-9]\d{9}$/.test(n)) return `+90${n.slice(1)}`;
  if (/^[2-5]\d{9}$/.test(n)) return `+90${n}`;
  return /^90[2-5]\d{9}$/.test(n) ? `+${n}` : null;
}
/** "5,32E+09": the spreadsheet shortened the number and its digits are lost. */
export const isShortenedNumber = (text: string): boolean => /^\d([.,]\d+)?E\+?\d+$/i.test(text);

const FIRST_YEAR = 1900;
/** The year of a year or a full date; day and month are dropped here and go nowhere. Two-digit years are not guessed. */
export function toBirthYear(text: string, thisYear: number): number | null {
  const years = text.match(/(?<!\d)\d{4}(?!\d)/g) ?? [];
  const year = years.length === 1 ? Number(years[0]) : NaN;
  return year >= FIRST_YEAR && year <= thisYear ? year : null;
}

const pick = <T>(table: readonly (readonly [T, readonly string[]])[], text: string): T | null => table.find(([, names]) => names.includes(importFold(text)))?.[0] ?? null;

export type Gender = "female" | "male" | "other";
const GENDERS: readonly (readonly [Gender, readonly string[]])[] = [
  ["female", ["k", "kadin", "bayan", "kiz", "f", "female", "woman"]],
  ["male", ["e", "erkek", "bay", "m", "male", "man"]],
  ["other", ["diger", "other"]],
];
export const toGender = (text: string): Gender | null => pick(GENDERS, text);

const YES_NO: readonly (readonly [boolean, readonly string[]])[] = [
  [true, ["evet", "e", "var", "x", "1", "true", "dogru", "yes", "y", "birincil", "primary"]],
  [false, ["hayir", "h", "yok", "0", "false", "yanlis", "no", "n", "ikincil", "secondary"]],
];
export const toYesNo = (text: string): boolean | null => (/^[✓✔☑]/u.test(text) ? true : pick(YES_NO, text));

const UNIT_WORDS: readonly (readonly [UnitKind, RegExp])[] = [
  ["block", /\b(blok|blogu|block|bina|building)\b/],
  ["ward", /\b(servis|servisi|ward|klinik)\b/],
  ["floor", /\b(kat|kati|floor|zemin|bodrum)\b/],
];
/** From the "unit type" cell, or from the unit's own name ("A Blok" → block). */
export const toUnitKind = (text: string): UnitKind | null => UNIT_WORDS.find(([, pattern]) => pattern.test(words(text).join(" ")))?.[0] ?? null;

const SERVICES: readonly (readonly [ServiceType, readonly string[]])[] = [
  ["residential", ["residential", "huzurevi", "yasam", "konaklama", "resthome", "nursinghome"]],
  ["care", ["care", "bakim", "bakimevi", "bakimmerkezi", "carehome", "carecenter", "carecentre"]],
];
export const toServiceType = (text: string): ServiceType | null => pick(SERVICES, text);

export type StaffRole = "manager" | "coordinator" | "caregiver";
const ROLES: readonly (readonly [StaffRole, RegExp])[] = [
  ["coordinator", /\b(koordinator\w*|coordinator)\b/],
  ["manager", /\b(yonetici\w*|mudur\w*|manager|director)\b/],
  ["caregiver", /\b(bakici\w*|hemsire\w*|bakim (elemani|personeli|destek)|caregiver|carer|nurse)\b/],
];
export const toRole = (text: string): StaffRole | null => ROLES.find(([, pattern]) => pattern.test(words(text).join(" ")))?.[0] ?? null;

/** The server's own pattern. */
const EMAIL = /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const EMAIL_MAX = 254;
export function toEmail(text: string): string | null {
  const email = text.toLowerCase();
  return email.length <= EMAIL_MAX && EMAIL.test(email) ? email : null;
}

export function toCount(text: string, max: number): number | null {
  const value = /^\d{1,3}$/.test(text) ? Number(text) : NaN;
  return value >= 1 && value <= max ? value : null;
}

/** Excel turns a room called "3-1" into a date. A date is never the name of a unit, room or bed. */
export const isDateCell = (text: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(text);
