import { describe, expect, it } from "vitest";
import blueprint from "../../../render.yaml?raw";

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
});
