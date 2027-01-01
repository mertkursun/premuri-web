import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { analyticsPath, isAnalyticsHost, isPrivatePath, readMeasurementId } from "../analytics/gate";
import { PUBLIC_ROUTES } from "../seo/routes";

describe("where analytics may run", () => {
  it.each(["premuri.app", "www.premuri.app"])("runs on the marketing host %s", (host) => {
    expect(isAnalyticsHost(host)).toBe(true);
  });

  it.each(["console.premuri.app", "admin.premuri.app", "localhost", "127.0.0.1", "premuri.app.evil.example", "staging.premuri.app", ""])("never runs on %s", (host) => {
    expect(isAnalyticsHost(host)).toBe(false);
  });

  it("needs a real GA4 measurement ID: empty or malformed means off", () => {
    expect(readMeasurementId("")).toBeNull();
    expect(readMeasurementId("UA-12345-1")).toBeNull();
    expect(readMeasurementId("G-ABC123'><script>")).toBeNull();
    expect(readMeasurementId("G-ABC123DEF4")).toBe("G-ABC123DEF4");
  });

  it("ships with the site's own measurement ID, the one baked into public/ga/gtag.js", () => {
    expect(readMeasurementId()).toBe("G-H15YWVBHK7");
  });

  it("serves a copy of gtag.js that was built for that measurement ID", () => {
    const copy = readFileSync(join(__dirname, "../../public/ga/gtag.js"), "utf8");
    expect(copy).toContain(`"${readMeasurementId()}"`);
  });
});

describe("what analytics may report", () => {
  it("reports every public page by its own path", () => {
    for (const route of PUBLIC_ROUTES) expect(analyticsPath(route.path)).toBe(route.path);
  });

  it("drops the query string, the hash and a trailing slash", () => {
    expect(analyticsPath("/privacy?token=abc&utm_source=x")).toBe("/privacy");
    expect(analyticsPath("/enterprise#lead")).toBe("/enterprise");
    expect(analyticsPath("/kurumsal/evde-bakim/")).toBe("/kurumsal/evde-bakim");
    expect(analyticsPath("/?code=SECRET#access_token=abc")).toBe("/");
  });

  it.each(["/card/", "/card/abc", "/ack/x", "/i/CODE", "/join/ABC123", "/join", "/c/ABC", "/dpa/2027-01-v1.pdf", "/console", "/console/patients/42", "/panel/login"])(
    "never reports the private address %s",
    (path) => {
      expect(isPrivatePath(path.split("?")[0] ?? "")).toBe(true);
      expect(analyticsPath(path)).toBeNull();
    },
  );

  it("never reports an address that is not a public page, whatever it holds", () => {
    expect(analyticsPath("/no-such-page")).toBeNull();
    expect(analyticsPath("/privacy/extra/SECRET")).toBeNull();
    expect(analyticsPath("/login/reset")).toBeNull();
    expect(analyticsPath("/index.html")).toBeNull();
  });

  it("does not take a public page for a private one by its first letters", () => {
    expect(isPrivatePath("/cycle")).toBe(false);
    expect(isPrivatePath("/i")).toBe(true);
  });
});
