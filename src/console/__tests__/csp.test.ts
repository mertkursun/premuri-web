import { describe, expect, it } from "vitest";
import blueprint from "../../../render.yaml?raw";
import { MAP_TILE_URL } from "../components/schedule/map/constants";

/** `node scripts/check-pdf-csp.mjs` proves the same against the built site in Chrome; this guards the text of the rule. */
const policies = [...blueprint.matchAll(/name: Content-Security-Policy\s+value: "([^"]+)"/g)].map((match) => match[1] ?? "");
const sources = (directive: string) => policies[0]?.split(";").map((part) => part.trim().split(/\s+/)).find(([name]) => name === directive)?.slice(1);

describe("Content-Security-Policy in render.yaml", () => {
  it("is one rule for the whole site: Render picks an arbitrary one of two matching rules", () => {
    expect(blueprint.match(/name: Content-Security-Policy/g)).toHaveLength(1);
    expect(policies).toHaveLength(1);
  });

  it("lets the PDF layout engine compile WebAssembly and nothing more", () => {
    expect(sources("script-src")).toEqual(["'self'", "'wasm-unsafe-eval'"]);
    expect(sources("default-src")).toEqual(["'self'"]);
  });

  it("loads map tiles from OpenStreetMap and from no other outside host; data stays with Supabase", () => {
    expect(sources("img-src")).toEqual(["'self'", "data:", "https://tile.openstreetmap.org"]);
    expect(sources("connect-src")?.some((source) => source.includes("openstreetmap"))).toBe(false);
  });

  it("names the host of the day map's default tile provider (a provider set at build time needs its host here too)", () => {
    expect(sources("img-src")).toContain(new URL(MAP_TILE_URL.replace(/\{[xyz]\}/g, "0")).origin);
  });

  it("needs nothing for the list import's worker: it comes from the site itself, never from a blob:", () => {
    expect(sources("worker-src")).toBeUndefined();
    expect(policies[0]).not.toMatch(/(script|child|default)-src[^;]*blob:/);
  });
});
