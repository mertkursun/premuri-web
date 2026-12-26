import { beforeEach, describe, expect, it, vi } from "vitest";
import association from "../../../public/.well-known/apple-app-site-association?raw";
import page from "../../../public/i/index.html?raw";
import logicSource from "../../../public/join-assets/referral.js?raw";
import viewSource from "../../../public/join-assets/referral-view.js?raw";
import blueprint from "../../../render.yaml?raw";

type Strings = Record<string, string>;
interface ReferralApi {
  parseReferralPath: (path: string) => string | null;
  formatCode: (code: string) => string;
  STRINGS: { tr: Strings; en: Strings };
  start: (win: unknown) => void;
}

const CODE = "PRM4K7QM2XN";
const SHOWN = "PRM-4K7Q-M2XN";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9)";
const DESKTOP = "Mozilla/5.0 (X11; Linux x86_64)";

/** The page's scripts are plain browser files, so they are run here the way the browser runs them. */
function loadApi(): ReferralApi {
  const module = { exports: {} as ReferralApi };
  new Function("module", logicSource)(module);
  return module.exports;
}
const api = loadApi();

function open(path: string, userAgent = IPHONE, language = "tr-TR") {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  const win = {
    document,
    location: { pathname: path, href: "" },
    navigator: { languages: [language], userAgent, clipboard: { writeText } },
  };
  new Function("window", viewSource)(win);
  api.start(win);
  return { win, writeText };
}

const text = () => document.body.textContent ?? "";
const link = (part: string) =>
  [...document.querySelectorAll("a")].find((node) => node.href.includes(part)) as HTMLAnchorElement;

beforeEach(() => {
  document.body.innerHTML = '<main id="app"></main>';
});

describe("referral code in the path", () => {
  it.each([`/i/${CODE}`, `/i/${CODE}/`, "/i/prm-4k7q-m2xn", "/i/PRM%204K7Q%20M2XN"])("accepts %s", (path) => {
    expect(api.parseReferralPath(path)).toBe(CODE);
  });

  it.each([
    "/i/",
    "/i/PRM4K7QM2X",
    "/i/PRM4K7QM2XNN",
    "/i/PRM4K7QM2X0",
    "/i/PRM4K7QM2XI",
    "/i/ABC4K7QM2XN",
    "/i/PRM4K7QM2X%C4%B1",
    "/i/%E0%A4%A",
    "/i/%3Cimg%20src%3Dx%3E",
    `/i/${CODE}/more`,
    `/join/${CODE}`,
  ])("rejects %s", (path) => {
    expect(api.parseReferralPath(path)).toBeNull();
  });
});

describe("referral page", () => {
  it("shows the grouped code and copies it", async () => {
    const { writeText } = open(`/i/${CODE}`);
    expect(document.querySelector(".code-plate")?.textContent).toBe(SHOWN);
    document.querySelector("button")?.click();
    expect(writeText).toHaveBeenCalledWith(SHOWN);
    await vi.waitFor(() =>
      expect(document.querySelector("[role=status]")?.textContent).toBe(api.STRINGS.tr.copyDone),
    );
  });

  it("selects the code when the clipboard refuses", async () => {
    const { writeText } = open(`/i/${CODE}`);
    writeText.mockRejectedValue(new Error("denied"));
    document.querySelector("button")?.click();
    await vi.waitFor(() => expect(text()).toContain(api.STRINGS.tr.copyFailed));
    expect(document.getSelection()?.toString()).toBe(SHOWN);
  });

  it("keeps the code out of both store addresses, also after a click", async () => {
    const { win } = open(`/i/${CODE}`, ANDROID);
    for (const part of ["apps.apple.com", "play.google.com"]) {
      win.location.href = "";
      expect(link(part).href).not.toMatch(/PRM|referrer/);
      link(part).click();
      await vi.waitFor(() => expect(win.location.href).toContain(part));
      expect(win.location.href).not.toMatch(/PRM|referrer/);
    }
  });

  it("promises no ready gift on Android and says where gifts are claimed", () => {
    open(`/i/${CODE}`, ANDROID);
    expect(text()).toContain(api.STRINGS.tr.noteAndroid);
    expect(text()).not.toContain(api.STRINGS.tr.stepGift);
  });

  it("shows the iPhone limit on a computer, not on an iPhone", () => {
    open(`/i/${CODE}`, DESKTOP);
    expect(text()).toContain(api.STRINGS.tr.noteOther);
    document.body.innerHTML = '<main id="app"></main>';
    open(`/i/${CODE}`, IPHONE);
    expect(document.querySelector(".note")).toBeNull();
  });

  it("stays calm on a bad link: no code, no copy button, stores only", () => {
    open("/i/PRM123", IPHONE, "en-US");
    expect(document.querySelector("h1")?.textContent).toBe(api.STRINGS.en.invalidTitle);
    expect(document.querySelector("button")).toBeNull();
    expect(text()).not.toContain("PRM123");
    expect(document.querySelectorAll("a")).toHaveLength(2);
  });
});

describe("referral page contract", () => {
  it("has the same text keys in both languages and no store-promotion words", () => {
    expect(Object.keys(api.STRINGS.en)).toEqual(Object.keys(api.STRINGS.tr));
    const all = JSON.stringify(api.STRINGS).toLocaleLowerCase("tr");
    expect(all).not.toMatch(/indirim|promosyon|ücretsiz|bedava|discount|promo|free|coupon/);
  });

  it("makes no network call and allows none", () => {
    expect(logicSource + viewSource).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|console\.|innerHTML/);
    expect(page).toContain("connect-src 'none'");
    expect(page).toContain('content="noindex,nofollow"');
    expect(page).toContain('content="no-referrer"');
  });

  it("is routed above the fallback, uncached, unindexed and opened by the app", () => {
    expect(blueprint).toMatch(/source: \/i\/\*\s+destination: \/i\/index\.html/);
    expect(blueprint.indexOf("source: /i/*")).toBeLessThan(blueprint.indexOf("source: /*\n"));
    expect(blueprint).toMatch(/path: \/i\/\*\s+name: Cache-Control\s+value: no-store/);
    expect(blueprint).toMatch(/path: \/i\/\*\s+name: X-Robots-Tag\s+value: noindex, nofollow/);
    expect(blueprint).toMatch(/path: \/i\/\*\s+name: Referrer-Policy\s+value: no-referrer/);
    const paths = JSON.parse(association).applinks.details[0].components.map((c: Record<string, string>) => c["/"]);
    expect(paths).toEqual(["/join/*", "/c/*", "/i/*"]);
  });
});
