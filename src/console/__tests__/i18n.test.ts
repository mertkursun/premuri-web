import { describe, expect, it } from "vitest";
import en from "../../i18n/locales/en/console.json";
import enAi from "../../i18n/locales/en/consoleAi.json";
import enImport from "../../i18n/locales/en/consoleImport.json";
import enSuggest from "../../i18n/locales/en/consoleSuggest.json";
import tr from "../../i18n/locales/tr/console.json";
import trAi from "../../i18n/locales/tr/consoleAi.json";
import trImport from "../../i18n/locales/tr/consoleImport.json";
import trSuggest from "../../i18n/locales/tr/consoleSuggest.json";

type Tree = { [key: string]: string | Tree };

function keys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [`${prefix}${key}`] : keys(value, `${prefix}${key}.`)));
}

/** Every console component's source, read by Vite at test time (tests excluded). */
const SOURCES = import.meta.glob<string>(["../**/*.tsx", "!./**"], { query: "?raw", import: "default", eager: true });

const CODE = { ...SOURCES, ...import.meta.glob<string>(["../**/*.ts", "!./**"], { query: "?raw", import: "default", eager: true }) };

describe("console i18n", () => {
  it("has the same keys in Turkish and English", () => {
    expect(keys(en as Tree).sort()).toEqual(keys(tr as Tree).sort());
  });

  it("has the same roster proposal and pattern keys in both languages", () => {
    expect(keys(enSuggest as Tree).sort()).toEqual(keys(trSuggest as Tree).sort());
  });

  it("has no empty strings", () => {
    const empty = (tree: Tree) => keys(tree).filter((k) => k.split(".").reduce<string | Tree>((node, part) => (node as Tree)[part], tree) === "");
    expect(empty(tr as Tree)).toEqual([]);
    expect(empty(en as Tree)).toEqual([]);
  });

  it("uses Turkish characters, not ASCII stand-ins, in common words", () => {
    const text = JSON.stringify(tr);
    for (const ascii of ["Giris", "Sifre", "Kurulus", "Cikis", "Guvenlik", "Dogrula"]) expect(text).not.toContain(ascii);
  });

  it("defines every key a component or hook asks for by name", () => {
    const known = new Set([...keys(tr as Tree), ...keys(trAi as Tree), ...keys(trSuggest as Tree)].map((key) => key.replace(/_(one|other)$/, "")));
    const asked = Object.values(CODE).flatMap((raw) => [...raw.matchAll(/\bt\("([A-Za-z_][\w.-]*)"/g)].map((match) => match[1] ?? ""));
    expect(asked.length).toBeGreaterThan(200);
    expect([...new Set(asked)].filter((key) => !known.has(key))).toEqual([]);
  });

  it("defines the AI texts in both languages, without an empty one", () => {
    expect(keys(enAi as Tree).sort()).toEqual(keys(trAi as Tree).sort());
    expect(JSON.stringify([trAi, enAi])).not.toContain('""');
  });

  it("defines every text of the list import, in both languages and without an empty one", () => {
    expect(keys(enImport as Tree).sort()).toEqual(keys(trImport as Tree).sort());
    expect(JSON.stringify([trImport, enImport])).not.toContain('""');
    const known = new Set(keys(trImport as Tree).map((key) => key.replace(/_(one|other)$/, "")));
    const asked = Object.values(CODE).flatMap((raw) => [...raw.matchAll(/\btx\("([A-Za-z_][\w.-]*)"/g)].map((match) => match[1] ?? ""));
    expect(asked.length).toBeGreaterThan(100);
    expect([...new Set(asked)].filter((key) => !known.has(key))).toEqual([]);
  });

  it("asks for no family of import texts that does not exist", () => {
    const known = keys(trImport as Tree);
    const families = Object.values(CODE).flatMap((raw) => [...raw.matchAll(/\btx\((?:[^)`{]*)`([A-Za-z_][\w.]*)\$\{/g)].map((match) => match[1] ?? ""));
    expect([...new Set(families)].filter((family) => !known.some((key) => key.startsWith(family)))).toEqual([]);
  });

  /* The number is of roster places left unfilled, not of hours. */
  it("counts the places left empty after publishing, not hours", () => {
    expect(trSuggest.publish.done).toContain("Boş kalan yer: {{empty}}");
  });

  it("keeps user-facing text out of the components", () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(20);
    const offenders = Object.entries(SOURCES).flatMap(([file, raw]) => {
      const source = raw.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
      /* Text directly between JSX tags that contains a letter, e.g. <p>Merhaba</p>. */
      const hits = source.match(/(?<![=-])>\s*[A-Za-zÇĞİÖŞÜçğıöşü][^<>{}=;]*</g) ?? [];
      return hits.filter((hit: string) => !/=>|&&|\|\||\?\s/.test(hit)).map((hit: string) => `${file}: ${hit.trim()}`);
    });
    expect(offenders).toEqual([]);
  });
});
