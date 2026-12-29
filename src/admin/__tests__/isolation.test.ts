import { describe, expect, it } from "vitest";

const sources = import.meta.glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const all = Object.entries(sources).filter(([file]) => !file.includes("__tests__"));
const admin = all.filter(([file]) => file.startsWith("/src/admin/"));
const rest = all.filter(([file]) => !file.startsWith("/src/admin/"));

const imports = (source: string) => [...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((match) => match[1] ?? "");

/** `import` path of `file` as a path under src/ (packages stay as they are). */
const resolve = (file: string, path: string) => (path.startsWith(".") ? new URL(path, `file://${file}`).pathname.replace(/^\/src\//, "") : path);
const local = (files: [string, string][]) => files.flatMap(([file, source]) => imports(source).filter((path) => path.startsWith(".")).map((path) => resolve(file, path)));

/**
 * What the panel may take from the console: its stylesheets and drawing-only pieces. Nothing that knows about
 * organisations, patients, the console's session or its texts.
 */
const SHARED = new Set([
  "console/auth/useIdleTimeout",
  "console/components/auth/DoorRing",
  "console/components/auth/LogoMark",
  "console/components/auth/OtpInput",
  "console/components/ui/Button",
  "console/components/ui/Dialog",
  "console/components/ui/Drawer",
  "console/components/ui/FilterSelect",
  "console/components/ui/Notice",
  "console/components/ui/SearchField",
  "console/components/ui/SelectField",
  "console/components/ui/TextField",
  "console/hooks/themeContext",
  "console/hooks/useDoorMotion",
  "console/hooks/useRailCollapsed",
  "console/hooks/useRailTip",
  "console/hooks/useTheme",
  "console/lib/breakpoints",
  "console/lib/download",
  "console/motion",
  "hooks/useMedia",
]);
const isStyle = (path: string) => /^(console\/)?styles\/[\w-]+\.css$/.test(path);

describe("the admin panel stays apart", () => {
  it("is never imported by the site or the console", () => {
    expect(local(rest).filter((path) => path.startsWith("admin/"))).toEqual([]);
  });

  it("takes only listed pieces and stylesheets from outside", () => {
    const outside = local(admin).filter((path) => !path.startsWith("admin/"));
    expect(outside.filter((path) => !SHARED.has(path) && !isStyle(path))).toEqual([]);
  });

  it("finds sources on both sides", () => {
    expect(admin.length).toBeGreaterThan(10);
    expect(rest.length).toBeGreaterThan(100);
  });
});
