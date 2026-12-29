import { describe, expect, it } from "vitest";
import { consoleBaseFor, consoleHostTarget, siteHref, withoutConsolePrefix } from "../routes/host";

describe("console host", () => {
  it("drops the prefix only on the console host", () => {
    expect(consoleBaseFor("console.premuri.app")).toBe("");
    expect(consoleBaseFor("premuri.app")).toBe("/console");
    expect(consoleBaseFor("localhost")).toBe("/console");
  });

  it("strips /console from an address", () => {
    expect(withoutConsolePrefix("/console")).toBe("/");
    expect(withoutConsolePrefix("/console/login/reset")).toBe("/login/reset");
    expect(withoutConsolePrefix("/consoles")).toBeNull();
    expect(withoutConsolePrefix("/login")).toBeNull();
  });

  it("sends the site's console addresses to the console host once it is live", () => {
    expect(consoleHostTarget("premuri.app", "/console/demo", true)).toBe("https://console.premuri.app/demo");
    expect(consoleHostTarget("www.premuri.app", "/console", true)).toBe("https://console.premuri.app/");
    expect(consoleHostTarget("premuri.app", "/console", false)).toBeNull();
    expect(consoleHostTarget("premuri.app", "/kurumsal", true)).toBeNull();
    expect(consoleHostTarget("localhost", "/console", true)).toBeNull();
    expect(consoleHostTarget("console.premuri.app", "/console", true)).toBeNull();
  });

  it("keeps site links relative away from the console host", () => {
    expect(siteHref("/support")).toBe("/support");
  });
});
