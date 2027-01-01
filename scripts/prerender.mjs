/**
 * Runs after `vite build`: writes one static HTML file per public page of the site (dist/<path>/index.html) with that page's
 * own title, description, canonical address, hreflang alternates, structured data and readable text, plus dist/shell.html
 * (the page every other address gets) and dist/sitemap.xml. The page list and the texts come from src/seo, loaded through
 * Vite so that the TypeScript and the translation files are read as the site reads them.
 *
 * The Search Console token, when src/config/site.ts holds one (GOOGLE_SITE_VERIFICATION), is written into every page.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const LOCALES = "src/i18n/locales";
const TOKEN = /^[\w-]{10,100}$/;

/** The files whose last commit dates a page. */
function sourcesOf(route) {
  if (route.kind === "legal") return [`${LOCALES}/tr/${route.ns}.json`, `${LOCALES}/en/${route.ns}.json`];
  if (route.kind === "enterprise") return [`${LOCALES}/tr/enterpriseTypes.json`, `${LOCALES}/en/enterpriseTypes.json`, "src/pages/EnterpriseTypePage.tsx", "src/components/enterprise"];
  return [`${LOCALES}/tr/home.json`, `${LOCALES}/en/home.json`, `${LOCALES}/tr/areas.json`, `${LOCALES}/en/areas.json`, "src/pages/HomePage.tsx", "src/components/sections"];
}

const today = new Date().toISOString().slice(0, 10);

/** Date of the last commit that touched the page's sources; the build date where the history is not available. */
function lastmod(route) {
  try {
    const date = execFileSync("git", ["log", "-1", "--format=%cs", "--", ...sourcesOf(route)], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today;
  } catch {
    return today;
  }
}

function checkedToken(token) {
  if (token && !TOKEN.test(token)) throw new Error("GOOGLE_SITE_VERIFICATION in src/config/site.ts must be the content value only, not the whole tag.");
  return token;
}

/** Render serves `/privacy` from dist/privacy/index.html only through a rewrite: every page needs its rule in render.yaml. */
function assertRewrites(routes) {
  const blueprint = readFileSync(join(ROOT, "render.yaml"), "utf8");
  const missing = routes.filter((route) => route.path !== "/" && !blueprint.includes(`source: ${route.path}\n        destination: ${route.path}/index.html`));
  if (missing.length > 0) throw new Error(`render.yaml has no rewrite for: ${missing.map((route) => route.path).join(", ")}`);
  if (!blueprint.includes("source: /*\n        destination: /shell.html")) throw new Error("render.yaml must send every other address to /shell.html");
}

const vite = await createServer({ root: ROOT, appType: "custom", logLevel: "error", server: { middlewareMode: true, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
try {
  const { renderPage, renderShell, buildSitemap } = await vite.ssrLoadModule("/src/seo/html.ts");
  const { PUBLIC_ROUTES } = await vite.ssrLoadModule("/src/seo/routes.ts");
  assertRewrites(PUBLIC_ROUTES);
  const template = readFileSync(join(DIST, "index.html"), "utf8");
  const { GOOGLE_SITE_VERIFICATION } = await vite.ssrLoadModule("/src/config/site.ts");
  const verification = checkedToken(GOOGLE_SITE_VERIFICATION);
  /* The shell first: it is cut from the untouched template, which the home page then overwrites. */
  writeFileSync(join(DIST, "shell.html"), renderShell(template));
  for (const route of PUBLIC_ROUTES) {
    const file = route.path === "/" ? join(DIST, "index.html") : join(DIST, route.path, "index.html");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, renderPage(template, route, verification));
  }
  writeFileSync(join(DIST, "sitemap.xml"), buildSitemap(lastmod));
  console.log(`prerender: ${PUBLIC_ROUTES.length} pages, shell.html and sitemap.xml written${verification ? " (with the Search Console token)" : ""}`);
} finally {
  await vite.close();
}
