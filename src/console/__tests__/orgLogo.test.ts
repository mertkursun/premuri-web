import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkLogoFile, isLogoPath, LOGO_MAX_BYTES, logoPublicUrl, measureImage, newLogoPath, type MeasureImage } from "../lib/logoModel";
import { createFake, DbError } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { fetchLogoDataUrl, parseLogoChange, removeLogo, uploadLogo } = await import("../services/orgLogo");
const { fetchMyMemberships, parseMembership } = await import("../services/orgSession");

const ORG = "0a000000-0000-4000-8000-000000000001";
const OLD = `${ORG}/11111111-1111-4111-8111-111111111111.png`;
const NEW_ID = "22222222-2222-4222-8222-222222222222";
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const file = (bytes: number[], type: string, name = "logo") => new File([new Uint8Array(bytes)], name, { type });
const wide: MeasureImage = async () => ({ width: 960, height: 240 });
const names = () => fake.state.calls.map((call) => call.name);

beforeEach(() => {
  fake = createFake();
  vi.spyOn(crypto, "randomUUID").mockReturnValue(NEW_ID);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("logo file checks", () => {
  it("accepts a PNG and a JPEG that are wide enough", async () => {
    expect(await checkLogoFile(file(PNG, "image/png"), wide)).toBeNull();
    expect(await checkLogoFile(file(JPEG, "image/jpeg"), wide)).toBeNull();
  });

  it("refuses every other type, SVG included, before anything is decoded", async () => {
    const measure = vi.fn(wide);
    for (const type of ["image/svg+xml", "image/gif", "image/webp", "application/pdf", ""]) expect(await checkLogoFile(file(PNG, type), measure)).toBe("type");
    expect(measure).not.toHaveBeenCalled();
  });

  it("refuses a file whose content is not what its type says", async () => {
    expect(await checkLogoFile(file([0x3c, 0x73, 0x76, 0x67], "image/png", "logo.png"), wide)).toBe("type");
    expect(await checkLogoFile(file(PNG, "image/jpeg"), wide)).toBe("type");
  });

  it("refuses more than 512 KB and accepts exactly 512 KB", async () => {
    const sized = (size: number) => file([...PNG, ...new Array<number>(size - PNG.length).fill(0)], "image/png");
    expect(LOGO_MAX_BYTES).toBe(512 * 1024);
    expect(await checkLogoFile(sized(LOGO_MAX_BYTES + 1), wide)).toBe("size");
    expect(await checkLogoFile(sized(LOGO_MAX_BYTES), wide)).toBeNull();
    expect(await checkLogoFile(file([], "image/png"), wide)).toBe("unreadable");
  });

  it("decodes the picture: narrower than 480 px is too small, an undecodable file is unreadable", async () => {
    expect(await checkLogoFile(file(PNG, "image/png"), async () => ({ width: 479, height: 2000 }))).toBe("small");
    expect(await checkLogoFile(file(PNG, "image/png"), async () => ({ width: 480, height: 96 }))).toBeNull();
    expect(await checkLogoFile(file(PNG, "image/png"), async () => null)).toBe("unreadable");
  });

  it("measures with the browser's decoder and gives up without one", async () => {
    expect(await measureImage(file(PNG, "image/png"))).toBeNull();
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", async () => ({ width: 640, height: 200, close }));
    expect(await measureImage(file(PNG, "image/png"))).toEqual({ width: 640, height: 200 });
    expect(close).toHaveBeenCalledOnce();
    vi.stubGlobal("createImageBitmap", async () => Promise.reject(new Error("not a picture")));
    expect(await measureImage(file(PNG, "image/png"))).toBeNull();
  });
});

describe("logo names and addresses", () => {
  it("builds `<org>/<uuid>.png|jpg` and nothing else", () => {
    expect(newLogoPath(ORG, NEW_ID, "image/png")).toBe(`${ORG}/${NEW_ID}.png`);
    expect(newLogoPath(ORG, NEW_ID, "image/jpeg")).toBe(`${ORG}/${NEW_ID}.jpg`);
    expect(newLogoPath(ORG, NEW_ID, "image/svg+xml")).toBeNull();
    expect(newLogoPath(ORG, "not-a-uuid", "image/png")).toBeNull();
    expect(newLogoPath("", NEW_ID, "image/png")).toBeNull();
  });

  it("knows a logo of this organization from any other name", () => {
    expect(isLogoPath(ORG, OLD)).toBe(true);
    for (const other of [null, 7, "", `other/${NEW_ID}.png`, `${ORG}/${NEW_ID}.svg`, `${ORG}/../${NEW_ID}.png`, `${ORG}/x/${NEW_ID}.png`, `${ORG}/${NEW_ID}.PNG`]) expect(isLogoPath(ORG, other)).toBe(false);
  });

  it("gives the public address", () => {
    expect(logoPublicUrl("https://p.supabase.co/", OLD)).toBe(`https://p.supabase.co/storage/v1/object/public/org-logos/${OLD}`);
    expect(logoPublicUrl(null, OLD)).toBeNull();
  });

  it("reads the answer of org_set_logo strictly", () => {
    expect(parseLogoChange(ORG, { status: "set", logo_path: `${ORG}/${NEW_ID}.png`, previous_path: OLD })).toEqual({ status: "set", logoPath: `${ORG}/${NEW_ID}.png`, previousPath: OLD });
    expect(parseLogoChange(ORG, { status: "removed", logo_path: null, previous_path: OLD })).toEqual({ status: "removed", logoPath: null, previousPath: OLD });
    expect(parseLogoChange(ORG, { status: "unchanged", logo_path: OLD, previous_path: null })?.previousPath).toBeNull();
    /* A previous name outside this organization's folder, or the current logo itself, is never handed on for deletion. */
    expect(parseLogoChange(ORG, { status: "set", logo_path: OLD, previous_path: "other/x.png" })?.previousPath).toBeNull();
    expect(parseLogoChange(ORG, { status: "set", logo_path: OLD, previous_path: OLD })?.previousPath).toBeNull();
    for (const bad of [null, [], { status: "done", logo_path: null, previous_path: null }, { status: "set", logo_path: null, previous_path: null }, { status: "removed", logo_path: OLD, previous_path: null }, { status: "set", logo_path: "other/x.png", previous_path: null }, { status: "set", logo_path: OLD, previous_path: null, extra: 1 }]) {
      expect(parseLogoChange(ORG, bad)).toBeNull();
    }
  });
});

describe("upload", () => {
  const png = () => file(PNG, "image/png");

  it("uploads, points the organization at the new object, then deletes the old one", async () => {
    fake.state.rpcs.org_set_logo = (args) => ({ status: "set", logo_path: args.p_path, previous_path: OLD });
    const result = await uploadLogo(ORG, png());
    expect(result).toEqual({ ok: true, data: { status: "set", logoPath: `${ORG}/${NEW_ID}.png`, previousPath: OLD } });
    expect(fake.state.calls).toEqual([
      { name: "storage.upload", args: { bucket: "org-logos", path: `${ORG}/${NEW_ID}.png`, type: "image/png", size: PNG.length, contentType: "image/png", upsert: false } },
      { name: "org_set_logo", args: { p_org_id: ORG, p_path: `${ORG}/${NEW_ID}.png` } },
      { name: "storage.remove", args: { bucket: "org-logos", paths: [OLD] } },
    ]);
  });

  it("deletes nothing after the first logo", async () => {
    fake.state.rpcs.org_set_logo = (args) => ({ status: "set", logo_path: args.p_path, previous_path: null });
    expect((await uploadLogo(ORG, file(JPEG, "image/jpeg"))).ok).toBe(true);
    expect(names()).toEqual(["storage.upload", "org_set_logo"]);
    expect(fake.callsOf("org_set_logo")).toEqual([{ p_org_id: ORG, p_path: `${ORG}/${NEW_ID}.jpg` }]);
  });

  it("succeeds when the old object cannot be deleted", async () => {
    fake.state.rpcs.org_set_logo = (args) => ({ status: "set", logo_path: args.p_path, previous_path: OLD });
    fake.state.onStorage = (kind) => (kind === "remove" ? { message: "down", status: 500 } : null);
    expect((await uploadLogo(ORG, png())).ok).toBe(true);
    fake.state.onStorage = (kind) => {
      if (kind === "remove") throw new Error("offline");
      return null;
    };
    expect((await uploadLogo(ORG, png())).ok).toBe(true);
  });

  it.each(["ORG_LOGO_PATH_INVALID", "ORG_LOGO_NOT_FOUND", "ORG_DEMO_READ_ONLY"] as const)("removes the new object again when the server refuses with %s", async (code) => {
    fake.state.rpcs.org_set_logo = () => {
      throw new DbError(code);
    };
    const result = await uploadLogo(ORG, png());
    expect(result).toEqual({ ok: false, error: { code, messageKey: `errors.org.${code}`, dbCode: "P0001" } });
    expect(fake.state.calls.slice(1)).toEqual([
      { name: "org_set_logo", args: { p_org_id: ORG, p_path: `${ORG}/${NEW_ID}.png` } },
      { name: "storage.remove", args: { bucket: "org-logos", paths: [`${ORG}/${NEW_ID}.png`] } },
    ]);
  });

  it("removes the new object when the caller is not the owner (42501 NOT_ALLOWED)", async () => {
    fake.state.rpcs.org_set_logo = () => {
      throw new DbError("NOT_ALLOWED", "42501");
    };
    expect((await uploadLogo(ORG, png())).ok ? null : "refused").toBe("refused");
    expect(names()).toEqual(["storage.upload", "org_set_logo", "storage.remove"]);
  });

  it("keeps the new object when the answer is lost or unreadable: the organization may already point at it", async () => {
    fake.state.rpcs.org_set_logo = () => {
      throw new TypeError("Failed to fetch");
    };
    expect((await uploadLogo(ORG, png())).ok).toBe(false);
    expect(names()).toEqual(["storage.upload", "org_set_logo"]);
    fake = createFake();
    fake.state.rpcs.org_set_logo = () => ({ status: "ok" });
    expect((await uploadLogo(ORG, png())).ok).toBe(false);
    expect(names()).toEqual(["storage.upload", "org_set_logo"]);
  });

  it("stops at a refused upload: no RPC, no delete", async () => {
    fake.state.onStorage = () => ({ message: "new row violates row-level security policy", statusCode: "403" });
    expect(await uploadLogo(ORG, png())).toEqual({ ok: false, error: { code: "NOT_ALLOWED", messageKey: "errors.org.NOT_ALLOWED", dbCode: null } });
    expect(await uploadLogo(ORG, png(), true)).toEqual({ ok: false, error: { code: "ORG_DEMO_READ_ONLY", messageKey: "errors.org.ORG_DEMO_READ_ONLY", dbCode: null } });
    fake.state.onStorage = () => ({ message: "The object exceeded the maximum allowed size", statusCode: "413" });
    expect((await uploadLogo(ORG, png(), true)).ok ? null : "generic").toBe("generic");
    fake.state.onStorage = () => {
      throw new Error("offline");
    };
    expect((await uploadLogo(ORG, png())).ok).toBe(false);
    expect(names()).toEqual(["storage.upload", "storage.upload", "storage.upload", "storage.upload"]);
  });

  it("never uploads a type without a name for it", async () => {
    expect(await uploadLogo(ORG, file(PNG, "image/svg+xml"))).toMatchObject({ ok: false, error: { code: "ORG_LOGO_PATH_INVALID" } });
    expect(fake.state.calls).toEqual([]);
  });
});

describe("remove", () => {
  it("clears the logo, then deletes the object it pointed at", async () => {
    fake.state.rpcs.org_set_logo = () => ({ status: "removed", logo_path: null, previous_path: OLD });
    expect(await removeLogo(ORG)).toEqual({ ok: true, data: { status: "removed", logoPath: null, previousPath: OLD } });
    expect(fake.state.calls).toEqual([
      { name: "org_set_logo", args: { p_org_id: ORG, p_path: null } },
      { name: "storage.remove", args: { bucket: "org-logos", paths: [OLD] } },
    ]);
  });

  it("deletes nothing when there was no logo or the server refuses", async () => {
    fake.state.rpcs.org_set_logo = () => ({ status: "unchanged", logo_path: null, previous_path: null });
    expect((await removeLogo(ORG)).ok).toBe(true);
    fake.state.rpcs.org_set_logo = () => {
      throw new DbError("ORG_DEMO_READ_ONLY");
    };
    expect(await removeLogo(ORG)).toMatchObject({ ok: false, error: { code: "ORG_DEMO_READ_ONLY" } });
    expect(names()).toEqual(["org_set_logo", "org_set_logo"]);
  });

  it("succeeds when the object cannot be deleted", async () => {
    fake.state.rpcs.org_set_logo = () => ({ status: "removed", logo_path: null, previous_path: OLD });
    fake.state.onStorage = () => ({ message: "down", status: 500 });
    expect((await removeLogo(ORG)).ok).toBe(true);
  });
});

describe("the picture behind a logo", () => {
  it("is read from the public address as a data address", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://p.supabase.co");
    const fetched = vi.fn(async () => new Response(new Uint8Array(PNG)));
    vi.stubGlobal("fetch", fetched);
    expect(await fetchLogoDataUrl(OLD)).toBe(`data:image/png;base64,${btoa(String.fromCharCode(...PNG))}`);
    expect(fetched.mock.calls).toEqual([[`https://p.supabase.co/storage/v1/object/public/org-logos/${OLD}`]]);
    expect((await fetchLogoDataUrl(OLD.replace(".png", ".jpg")))?.startsWith("data:image/jpeg;base64,")).toBe(true);
  });

  it("is null when it cannot be read", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://p.supabase.co");
    vi.stubGlobal("fetch", async () => new Response("gone", { status: 404 }));
    expect(await fetchLogoDataUrl(OLD)).toBeNull();
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
    expect(await fetchLogoDataUrl(OLD)).toBeNull();
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array(0)));
    expect(await fetchLogoDataUrl(OLD)).toBeNull();
    vi.stubEnv("VITE_SUPABASE_URL", "");
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    expect(await fetchLogoDataUrl(OLD)).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("membership read", () => {
  const row = (org: Record<string, unknown>) => ({ id: "m1", org_id: ORG, user_id: "u1", role: "owner", status: "active", confidentiality_ack_at: null, organizations: { name: "Sarmaşık", timezone: "Europe/Istanbul", status: "active", ...org } });

  it("reads the logo and the demo flag, and nothing it cannot trust", () => {
    expect(parseMembership(row({}))).toMatchObject({ isDemo: false, demoResetsAt: null, logoPath: null });
    expect(parseMembership(row({ logo_path: null, is_demo: false, demo_resets_at: null }))).toMatchObject({ isDemo: false, demoResetsAt: null, logoPath: null });
    expect(parseMembership(row({ logo_path: OLD, is_demo: true, demo_resets_at: "2026-12-26T00:00:00+00:00" }))).toMatchObject({ isDemo: true, demoResetsAt: "2026-12-26T00:00:00+00:00", logoPath: OLD });
    expect(parseMembership(row({ logo_path: `other/${NEW_ID}.png`, is_demo: "true", demo_resets_at: "2026-12-26T00:00:00Z" }))).toMatchObject({ isDemo: false, demoResetsAt: null, logoPath: null });
    expect(parseMembership(row({ is_demo: true, demo_resets_at: "soon" }))).toMatchObject({ isDemo: true, demoResetsAt: null });
  });

  it("asks once, and falls back to the old columns only while the migrations are missing", async () => {
    const selects: string[] = [];
    const answers: { data: unknown; error: unknown }[] = [];
    const client = { from: () => ({ select: (columns: string) => ({ eq: async () => (selects.push(columns), answers.shift()) }) }) };
    fake = { ...fake, client: client as unknown as typeof fake.client };
    answers.push({ data: [row({ is_demo: true })], error: null });
    expect(await fetchMyMemberships("u1")).toMatchObject({ ok: true, data: [{ isDemo: true }] });
    expect(selects).toEqual(["id, org_id, role, status, confidentiality_ack_at, organizations(name, timezone, status, logo_path, is_demo, demo_resets_at)"]);
    answers.push({ data: null, error: { code: "42703", message: "column organizations_1.is_demo does not exist" } }, { data: [row({})], error: null });
    expect(await fetchMyMemberships("u1")).toMatchObject({ ok: true, data: [{ isDemo: false, logoPath: null }] });
    expect(selects.slice(1)).toEqual([selects[0], "id, org_id, role, status, confidentiality_ack_at, organizations(name, timezone, status)"]);
    answers.push({ data: null, error: { code: "08006", message: "down" } });
    expect((await fetchMyMemberships("u1")).ok).toBe(false);
    expect(selects).toHaveLength(4);
  });
});
