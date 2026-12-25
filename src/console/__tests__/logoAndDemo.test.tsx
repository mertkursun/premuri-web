import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OrgMembership } from "../types/org";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
vi.mock("../config/dpa", () => ({ DPA_DOCUMENTS: { "2027-01-v1": "/dpa/v1.pdf" } }));
const { renderConsole, type } = await import("./renderConsole");
const { setDisplayPreferences } = await import("../hooks/preferences");
const { inviteStaff } = await import("../services/invites");
const { resetConsoleStep } = await import("../services/staffStep");
const { updateSettings } = await import("../services/orgSettings");

const LOGO = "o1/11111111-1111-4111-8111-111111111111.png";
const NEW_ID = "22222222-2222-4222-8222-222222222222";
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const DEMO: Partial<OrgMembership> = { isDemo: true, demoResetsAt: "2026-12-26T00:00:00Z" };
const DEMO_MESSAGE = "Demo kurumunda değişiklik kaydedilmez.";
const fetched = vi.fn(async (_url: string) => new Response(new Uint8Array(PNG)));
const picture = (type = "image/png", bytes = PNG, name = "logo.png") => new File([new Uint8Array(bytes)], name, { type });
const names = () => fake.state.calls.map((call) => call.name).filter((name) => name.startsWith("storage.") || name === "org_set_logo");

beforeEach(() => {
  window.localStorage.clear();
  setDisplayPreferences({ density: "comfortable", hasShortcuts: true });
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.organizations = [{ id: "o1", name: "Sarmaşık Evde Bakım", legal_name: "Sarmaşık Sağlık Ltd. Şti.", timezone: "Europe/Istanbul", controller_contact_email: "kvkk@kurum.example", visit_location_mode: "off", ai_enabled: false, dpa_version: "2027-01-v1", dpa_accepted_at: "2026-12-01T09:00:00Z", dpa_accepted_by: "u-deniz" }];
  fake.state.tables.org_members = [memberRow("deniz", "owner")];
  fake.state.tables.member_profiles = [{ id: "u-deniz", full_name: "Deniz Kaya" }];
  fake.state.tables.enterprise_settings = [{ dpa_version: "2027-01-v1" }];
  fake.state.tables.org_access_log = [];
  fetched.mockClear();
  vi.stubGlobal("fetch", fetched);
  vi.stubGlobal("createImageBitmap", async () => ({ width: 960, height: 240, close: () => undefined }));
  vi.stubEnv("VITE_SUPABASE_URL", "https://p.supabase.co");
  vi.spyOn(crypto, "randomUUID").mockReturnValue(NEW_ID);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const open = async (role: "owner" | "manager" | "coordinator" = "owner", org: Partial<OrgMembership> = {}) => {
  await renderConsole("/console/settings", role, org);
  await screen.findByRole("heading", { name: "Kurum bilgileri" });
};
const logo = () => within(screen.getByRole("group", { name: "Kurum logosu" }));
const choose = (file: File) => fireEvent.change(document.getElementById("org-logo-file") as HTMLInputElement, { target: { files: [file] } });

describe("organization logo in settings", () => {
  it("offers the owner an upload and asks the server for nothing while there is no logo", async () => {
    await open();
    expect(logo().getByText("Logo yok")).toBeTruthy();
    expect(logo().getByRole("button", { name: "Logo yükle" })).toBeTruthy();
    expect(logo().queryByRole("button", { name: "Logoyu kaldır" })).toBeNull();
    expect(logo().getByText(/^PNG ya da JPEG, en çok 512 KB, en az 480 px genişlik\./)).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
    expect(names()).toEqual([]);
  });

  it("shows a manager and a coordinator the logo and no controls", async () => {
    for (const role of ["manager", "coordinator"] as const) {
      await open(role, { logoPath: LOGO });
      const image = await logo().findByRole<HTMLImageElement>("img", { name: "Sarmaşık Evde Bakım" });
      expect(image.src.startsWith("data:image/png;base64,")).toBe(true);
      expect(logo().queryByRole("button")).toBeNull();
      expect(document.getElementById("org-logo-file")).toBeNull();
      cleanup();
    }
    expect(fetched.mock.calls.map(([url]) => url)).toEqual(Array.from({ length: 2 }, () => `https://p.supabase.co/storage/v1/object/public/org-logos/${LOGO}`));
  });

  it("offers a retry when the logo cannot be read, and shows it once the read works", async () => {
    fetched.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await open("manager", { logoPath: LOGO });
    expect((await logo().findByText("Logo şu an gösterilemiyor.")).getAttribute("role")).toBe("status");
    expect(logo().queryByRole("img")).toBeNull();
    fireEvent.click(logo().getByRole("button", { name: "Yeniden dene" }));
    expect(await logo().findByRole("img", { name: "Sarmaşık Evde Bakım" })).toBeTruthy();
    expect(logo().queryByRole("button", { name: "Yeniden dene" })).toBeNull();
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("shows a spinner, not words, while the logo is read", async () => {
    let release: (answer: Response) => void = () => undefined;
    fetched.mockReturnValueOnce(new Promise<Response>((resolve) => { release = resolve; }));
    await open("manager", { logoPath: LOGO });
    expect(logo().getByRole("status").textContent).toBe("Yükleniyor…");
    expect(logo().getByRole("status").className).toBe("pc-sr");
    expect(screen.getByRole("group", { name: "Kurum logosu" }).querySelector("svg.pc-spin")).not.toBeNull();
    release(new Response(new Uint8Array(PNG)));
    expect(await logo().findByRole("img", { name: "Sarmaşık Evde Bakım" })).toBeTruthy();
    expect(logo().queryByRole("status")).toBeNull();
  });

  it("shows them nothing new when the organization has no logo", async () => {
    await open("manager");
    expect(screen.queryByRole("group", { name: "Kurum logosu" })).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
  });

  it("names what is wrong with a file under the field and sends nothing", async () => {
    await open();
    choose(picture("image/svg+xml", [0x3c, 0x73, 0x76, 0x67], "logo.svg"));
    expect((await logo().findByRole("alert")).textContent).toBe("Bu dosya türü kabul edilmiyor. PNG ya da JPEG bir dosya seçin.");
    choose(picture("image/png", [...PNG, ...new Array<number>(512 * 1024).fill(0)]));
    await waitFor(() => expect(logo().getByRole("alert").textContent).toBe("Dosya 512 KB'tan büyük. Daha küçük bir dosya seçin."));
    vi.stubGlobal("createImageBitmap", async () => ({ width: 320, height: 320, close: () => undefined }));
    choose(picture());
    await waitFor(() => expect(logo().getByRole("alert").textContent).toBe("Görsel 480 px'ten dar. En az 480 px genişliğinde bir görsel seçin."));
    vi.stubGlobal("createImageBitmap", async () => Promise.reject(new Error("broken")));
    choose(picture());
    await waitFor(() => expect(logo().getByRole("alert").textContent).toBe("Görsel okunamadı. Başka bir PNG ya da JPEG dosyası seçin."));
    expect(names()).toEqual([]);
  });

  it("uploads for the owner: upload, RPC, delete of the old object, confirmation", async () => {
    fake.state.rpcs.org_set_logo = (args) => ({ status: "set", logo_path: args.p_path, previous_path: LOGO });
    await open("owner", { logoPath: LOGO });
    expect(logo().getByRole("button", { name: "Logoyu değiştir" })).toBeTruthy();
    choose(picture());
    expect(await screen.findByText("Logo yüklendi.")).toBeTruthy();
    expect(names()).toEqual(["storage.upload", "org_set_logo", "storage.remove"]);
    expect(fake.callsOf("org_set_logo")).toEqual([{ p_org_id: "o1", p_path: `o1/${NEW_ID}.png` }]);
    expect(fake.callsOf("storage.remove")).toEqual([{ bucket: "org-logos", paths: [LOGO] }]);
    expect(logo().queryByRole("alert")).toBeNull();
  });

  it("removes only after the owner confirms", async () => {
    fake.state.rpcs.org_set_logo = () => ({ status: "removed", logo_path: null, previous_path: LOGO });
    await open("owner", { logoPath: LOGO });
    fireEvent.click(logo().getByRole("button", { name: "Logoyu kaldır" }));
    const dialog = within(screen.getByRole("dialog", { name: "Kurum logosu kaldırılsın mı?" }));
    expect(names()).toEqual([]);
    fireEvent.click(dialog.getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(names()).toEqual([]);
    fireEvent.click(logo().getByRole("button", { name: "Logoyu kaldır" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Logoyu kaldır" }));
    expect(await screen.findByText("Logo kaldırıldı.")).toBeTruthy();
    expect(fake.callsOf("org_set_logo")).toEqual([{ p_org_id: "o1", p_path: null }]);
    expect(names()).toEqual(["org_set_logo", "storage.remove"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["ORG_LOGO_NOT_FOUND", "Yüklenen dosya bulunamadı. Logoyu yeniden yükleyin."],
    ["ORG_LOGO_PATH_INVALID", "Logo kaydedilemedi. Dosyayı yeniden yükleyin."],
    ["ORG_DEMO_READ_ONLY", DEMO_MESSAGE],
    ["ORG_CONTRACT_INACTIVE", "Kurum sözleşmesi etkin değil. Kurum sahibi Premuri ile iletişime geçmeli."],
  ])("says what happened when the server answers %s", async (code, message) => {
    fake.state.rpcs.org_set_logo = () => {
      throw new DbError(code);
    };
    await open();
    choose(picture());
    expect(await logo().findByText(message)).toBeTruthy();
    expect(names()).toEqual(["storage.upload", "org_set_logo", "storage.remove"]);
  });

  it("says who may change the logo when the server refuses the caller", async () => {
    fake.state.rpcs.org_set_logo = () => {
      throw new DbError("NOT_ALLOWED", "42501");
    };
    await open("owner", { logoPath: LOGO });
    fireEvent.click(logo().getByRole("button", { name: "Logoyu kaldır" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Logoyu kaldır" }));
    expect((await within(screen.getByRole("dialog")).findByRole("alert")).textContent).not.toBe("");
    expect(names()).toEqual(["org_set_logo"]);
  });
});

describe("demo organization", () => {
  it("shows the band on a demo organization only, with the reset time in the organization's time zone", async () => {
    await open("manager", DEMO);
    const band = screen.getByRole("note", { name: "Demo kurumu" });
    expect(band.textContent).toBe("Demo kurumuBuradaki kişiler ve kayıtlar örnektir. Değişiklikler kaydedilmez.Sonraki sıfırlama: 26 Ara 2026 03:00.");
    expect(within(band).queryByRole("button")).toBeNull();
    expect(document.title).toBe("Demo · Ayarlar · Sarmaşık Evde Bakım · Premuri Konsol");
    cleanup();
    await open("manager");
    expect(screen.queryByRole("note")).toBeNull();
    expect(document.title).toBe("Ayarlar · Sarmaşık Evde Bakım · Premuri Konsol");
  });

  it("leaves the reset line out when no reset is planned", async () => {
    await open("owner", { isDemo: true, demoResetsAt: null });
    expect(screen.getByRole("note", { name: "Demo kurumu" }).textContent).toBe("Demo kurumuBuradaki kişiler ve kayıtlar örnektir. Değişiklikler kaydedilmez.");
  });

  it("keeps the write controls and answers a write with one message", async () => {
    fake.state.onWrite = () => {
      throw new DbError("ORG_DEMO_READ_ONLY");
    };
    await open("owner", DEMO);
    const card = within(screen.getByRole("region", { name: "Kurum bilgileri" }));
    type("Kurum adı", "Yeni Ad");
    fireEvent.click(card.getByRole("button", { name: "Değişiklikleri kaydet" }));
    expect(await card.findByText(DEMO_MESSAGE)).toBeTruthy();
    expect(card.getByRole("button", { name: "Logo yükle" })).toBeTruthy();
  });

  it("answers a refused upload in a demo organization with the same message", async () => {
    fake.state.onStorage = () => ({ message: "new row violates row-level security policy", statusCode: "403" });
    await open("owner", DEMO);
    choose(picture());
    expect(await logo().findByText(DEMO_MESSAGE)).toBeTruthy();
    expect(names()).toEqual(["storage.upload"]);
  });

  it("maps the code from an RPC, a table write and both Edge Functions to the same error", async () => {
    const expected = { code: "ORG_DEMO_READ_ONLY", messageKey: "errors.org.ORG_DEMO_READ_ONLY" };
    fake.state.onWrite = () => {
      throw new DbError("ORG_DEMO_READ_ONLY");
    };
    expect(await updateSettings("o1", { name: "Yeni Ad" })).toMatchObject({ ok: false, error: { ...expected, dbCode: "P0001" } });
    const refusal = () => ({ data: null, error: { name: "FunctionsHttpError", context: new Response(JSON.stringify({ error: "ORG_DEMO_READ_ONLY" }), { status: 403 }) } });
    fake.state.invoke = async () => refusal();
    expect(await inviteStaff("o1", "caregiver", ["a@kurum.example"])).toEqual({ ok: false, error: { ...expected, dbCode: null } });
    expect(await resetConsoleStep("m2")).toEqual({ ok: false, error: { ...expected, dbCode: null } });
    expect(fake.state.calls.map((call) => call.name)).toEqual(["org-invite-staff", "org-console-step-reset"]);
  });
});
