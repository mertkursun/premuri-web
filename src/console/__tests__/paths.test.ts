import { describe, expect, it } from "vitest";
import { isConsolePath, isLoginPath, panelRedirect, PATHS, safeNext, withQuery } from "../routes/paths";

describe("console paths", () => {
  it("recognises console and login addresses", () => {
    expect(isConsolePath("/console")).toBe(true);
    expect(isConsolePath("/console/staff")).toBe(true);
    expect(isConsolePath("/consoles")).toBe(false);
    expect(isLoginPath("/console/login/mfa")).toBe(true);
    expect(isLoginPath("/console/staff")).toBe(false);
  });

  it("redirects /panel and /panel/* to /console", () => {
    expect(panelRedirect("/panel")).toBe("/console");
    expect(panelRedirect("/panel/")).toBe("/console");
    expect(panelRedirect("/panel/staff")).toBe("/console/staff");
    expect(panelRedirect("/panelist")).toBeNull();
    expect(panelRedirect("/")).toBeNull();
  });

  it("only accepts internal console targets for next", () => {
    expect(safeNext("/console/staff?x=1")).toBe("/console/staff?x=1");
    expect(safeNext("https://evil.example/console")).toBe(PATHS.home);
    expect(safeNext("//evil.example")).toBe(PATHS.home);
    expect(safeNext("/console\\evil")).toBe(PATHS.home);
    expect(safeNext("/console/login/mfa")).toBe(PATHS.home);
    expect(safeNext("/privacy")).toBe(PATHS.home);
    expect(safeNext(null)).toBe(PATHS.home);
  });

  it("builds query strings and skips empty values", () => {
    expect(withQuery(PATHS.login, { reason: "timeout", next: null })).toBe("/console/login?reason=timeout");
    expect(withQuery(PATHS.login, {})).toBe("/console/login");
  });
});
