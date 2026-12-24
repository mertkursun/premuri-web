import { describe, expect, it } from "vitest";
import en from "../../i18n/locales/en/console.json";
import tr from "../../i18n/locales/tr/console.json";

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
    const known = new Set(keys(tr as Tree).map((key) => key.replace(/_(one|other)$/, "")));
    const asked = Object.values(CODE).flatMap((raw) => [...raw.matchAll(/\bt\("([A-Za-z_][\w.-]*)"/g)].map((match) => match[1] ?? ""));
    expect(asked.length).toBeGreaterThan(200);
    expect([...new Set(asked)].filter((key) => !known.has(key))).toEqual([]);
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
