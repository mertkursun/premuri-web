import type { HelpSection } from "./helpIndex";

export interface GuideEntry extends HelpSection { number: string | null; name: string; parentName: string | null }

const NUMBERED = /^(\d+(?:\.\d+)?)\.?\s+(.*)$/;
const split = (title: string) => {
  const found = NUMBERED.exec(title);
  return found ? { number: found[1] ?? null, name: found[2] ?? title } : { number: null, name: title };
};

export const toEntries = (sections: readonly HelpSection[]): GuideEntry[] =>
  sections.map((section) => ({ ...section, ...split(section.title), parentName: section.parent ? split(section.parent).name : null }));

/** Turkish letters and their plain forms read the same, so a question typed without them still finds its section. */
const fold = (text: string): string => text.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/\p{M}/gu, "");
const words = (text: string): string[] => fold(text).match(/[\p{L}\p{N}]+/gu) ?? [];

const STOP = new Set(["nasil", "ne", "neden", "nerede", "nereden", "bir", "bu", "ve", "ile", "icin", "mi", "mu", "da", "de", "yapilir", "how", "do", "does", "the", "an", "to", "is", "what", "where", "can"]);
/** Turkish adds suffixes at the end: compare the beginning of a longer word. */
const stem = (word: string): string => word.slice(0, word.length <= 4 ? word.length : word.length <= 6 ? 4 : word.length - 3);

const RESULT_LIMIT = 8;
const BODY_CAP = 3;

/** Plain keyword search over the guide; no model and no request. */
export function searchGuide(entries: readonly GuideEntry[], query: string): GuideEntry[] {
  const terms = [...new Set(words(query).filter((word) => word.length > 1 && !STOP.has(word)).map(stem))];
  if (terms.length === 0) return [];
  const needed = Math.ceil(terms.length / 2);
  return entries
    .filter((entry) => entry.body !== "")
    .map((entry) => {
      const title = words(entry.name);
      const parent = words(entry.parentName ?? "");
      const body = words(entry.body);
      let matched = 0;
      let score = 0;
      for (const term of terms) {
        const hit = (list: readonly string[]) => list.filter((word) => word.startsWith(term)).length;
        const points = (hit(title) > 0 ? 8 : 0) + (hit(parent) > 0 ? 2 : 0) + Math.min(BODY_CAP, hit(body));
        if (points > 0) matched += 1;
        score += points;
      }
      return { entry, matched, score };
    })
    .filter((item) => item.matched >= needed)
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .slice(0, RESULT_LIMIT)
    .map((item) => item.entry);
}

export const FREQUENT: Record<"home" | "facility", readonly string[]> = {
  home: ["5.1", "5.2", "5.3", "5.4"],
  facility: ["5.11", "4.19", "4.21", "4.22"],
};
export const byNumber = (entries: readonly GuideEntry[], numbers: readonly string[]): GuideEntry[] =>
  numbers.flatMap((number) => entries.find((entry) => entry.number === number) ?? []);
