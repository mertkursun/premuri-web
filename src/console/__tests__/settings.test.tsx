import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const documents: Record<string, string> = {};
vi.mock("../config/dpa", () => ({ DPA_DOCUMENTS: documents }));
const { renderConsole, click, type } = await import("./renderConsole");
const { setDisplayPreferences } = await import("../hooks/preferences");
const { goTo } = await import("../routes/location");

const org = (over: Record<string, unknown> = {}) => ({ id: "o1", name: "Sarmaşık Evde Bakım", legal_name: "Sarmaşık Sağlık Ltd. Şti.", timezone: "Europe/Istanbul", controller_contact_email: null, visit_location_mode: "off", ai_enabled: false, dpa_version: null, dpa_accepted_at: null, dpa_accepted_by: null, ...over });

beforeEach(() => {
  window.localStorage.clear();
  setDisplayPreferences({ density: "comfortable", hasShortcuts: true });
  Object.keys(documents).forEach((key) => delete documents[key]);
  documents["2027-01-v1"] = "/dpa/v1.pdf";
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.organizations = [org()];
  fake.state.tables.org_members = [memberRow("deniz", "owner")];
  fake.state.tables.member_profiles = [{ id: "u-deniz", full_name: "Deniz Kaya" }];
  fake.state.tables.enterprise_settings = [{ dpa_version: "2027-01-v1", visit_retention_months: 60, shift_retention_months: 24, alert_retention_months: 12, audit_retention_months: 36, consent_retention_months: 60, usage_retention_months: 120, invite_retention_days: 90, terminated_purge_days: 90 }];
  fake.state.tables.org_access_log = [{ id: 5, org_id: "o1", actor_user_id: "u-deniz", actor_role: "owner", action: "settings_change", detail: { fields: ["name"] }, occurred_at: "2026-12-21T09:00:00Z", org_patient_id: null }];
});
afterEach(cleanup);

const open = async (role: "owner" | "manager" | "coordinator" = "owner") => {
  await renderConsole("/console/settings", role);
  await screen.findByRole("heading", { name: "Kurum bilgileri" });
};
const section = (name: string) => within(screen.getByRole("region", { name }));
const written = () => fake.state.writes.map((write) => write.values);

describe("organization settings", () => {
  it("saves only what changed and shows who changed the section last", async () => {
    await open();
    expect(await screen.findByText(/^Son değişiklik: Deniz Kaya · 21 Ara 2026 12:00$/)).toBeTruthy();
    const save = section("Kurum bilgileri").getByRole<HTMLButtonElement>("button", { name: "Değişiklikleri kaydet" });
    expect(save.disabled).toBe(true);
    type("Veri sorumlusu iletişim adresi", "kvkk@");
    fireEvent.click(save);
    expect(screen.getByText("Geçerli bir e-posta adresi girin.")).toBeTruthy();
    expect(written()).toEqual([]);
    type("Veri sorumlusu iletişim adresi", "kvkk@kurum.example");
    fireEvent.click(save);
    await waitFor(() => expect(written()).toEqual([{ controller_contact_email: "kvkk@kurum.example" }]));
    expect(await screen.findByText("Ayarlar kaydedildi.")).toBeTruthy();
  });

  it("saves the time zone and the visit location on their own", async () => {
    await open();
    fireEvent.change(document.getElementById("settings-timezone") as HTMLSelectElement, { target: { value: "Europe/Berlin" } });
    fireEvent.click(section("Saat dilimi").getByRole("button", { name: "Değişiklikleri kaydet" }));
    await waitFor(() => expect(written()).toEqual([{ timezone: "Europe/Berlin" }]));
    fireEvent.click(screen.getByLabelText("Adrese mesafe"));
    fireEvent.click(section("Ziyaret konumu").getByRole("button", { name: "Değişiklikleri kaydet" }));
    await waitFor(() => expect(written()[1]).toEqual({ visit_location_mode: "distance" }));
  });

  it("names the sub-processor before AI is switched on; off needs no question", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: "Yapay zekâ özelliklerini aç" }));
    const dialog = within(screen.getByRole("dialog", { name: "Yapay zekâ açılsın mı?" }));
    expect(dialog.getByText(/Groq \(ABD\)/)).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Vazgeç" }));
    expect(written()).toEqual([]);
    fireEvent.click(screen.getByRole("switch", { name: "Yapay zekâ özelliklerini aç" }));
    click("Aç");
    await waitFor(() => expect(written()).toEqual([{ ai_enabled: true }]));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Yapay zekâ özelliklerini aç" }).getAttribute("aria-checked")).toBe("true"));
    fireEvent.click(screen.getByRole("switch", { name: "Yapay zekâ özelliklerini aç" }));
    await waitFor(() => expect(written()[1]).toEqual({ ai_enabled: false }));
  });

  it("shows the retention periods without a field", async () => {
    await open();
    expect(await screen.findByText("36 ay")).toBeTruthy();
    expect(section("Saklama süreleri").queryAllByRole("textbox")).toEqual([]);
    expect(section("Saklama süreleri").queryAllByRole("button")).toEqual([]);
  });

  it.each(["manager", "coordinator"] as const)("gives a %s no way to change the organization", async (role) => {
    await open(role);
    expect(screen.getByText(/yalnız kurum sahibi değiştirebilir/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Değişiklikleri kaydet" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Onayla" })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("switch", { name: "Yapay zekâ özelliklerini aç" }).disabled).toBe(true);
    expect(await screen.findByText("Sözleşmeyi yalnız kurum sahibi onaylayabilir.")).toBeTruthy();
    if (role === "coordinator") expect(fake.state.reads).not.toContain("org_access_log");
  });

  it("treats an update that reached no row as refused", async () => {
    fake.state.onWrite = () => false;
    await open();
    type("Kurum adı", "Yeni Ad");
    fireEvent.click(section("Kurum bilgileri").getByRole("button", { name: "Değişiklikleri kaydet" }));
    expect(await screen.findByText(/Bu işlem için yetkiniz yok/)).toBeTruthy();
  });

  it("asks before leaving with unsaved changes", async () => {
    const confirm = vi.fn(() => false);
    window.confirm = confirm;
    await open();
    type("Kurum adı", "Yeni Ad");
    goTo("/console/alerts");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/console/settings");
    type("Kurum adı", "Sarmaşık Evde Bakım");
    goTo("/console/alerts");
    expect(window.location.pathname).toBe("/console/alerts");
  });
});

describe("data processing agreement", () => {
  it("needs the ticked box, then writes only the version", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Onayla" }));
    expect(screen.getByText("Önce onay kutusunu işaretleyin.")).toBeTruthy();
    expect(written()).toEqual([]);
    expect(screen.getByRole("link", { name: /Sözleşme metnini aç/ }).getAttribute("href")).toBe("/dpa/v1.pdf");
    fireEvent.click(screen.getByLabelText("Kurum adına okudum ve onaylıyorum"));
    click("Onayla");
    await waitFor(() => expect(written()).toEqual([{ dpa_version: "2027-01-v1" }]));
  });

  it("cannot be accepted while its text is not published", async () => {
    delete documents["2027-01-v1"];
    await open();
    expect(await screen.findByText(/metni henüz yayınlanmadı/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Onayla" })).toBeNull();
  });

  it("shows who accepted, asks again for a newer version, and explains a stale one", async () => {
    fake.state.tables.organizations = [org({ dpa_version: "2026-v0", dpa_accepted_at: "2026-12-03T09:00:00Z", dpa_accepted_by: "u-deniz" })];
    fake.state.onWrite = () => {
      throw new DbError("ORG_DPA_VERSION_INVALID");
    };
    await open();
    expect(await screen.findByText(/^Onaylı sürüm eski: 2026-v0 · 3 Ara 2026 · Onaylayan: Deniz Kaya/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Kurum adına okudum ve onaylıyorum"));
    click("Onayla");
    expect(await screen.findByText(/Sözleşmenin yeni bir sürümü var/)).toBeTruthy();
    cleanup();
    fake.state.tables.organizations = [org({ dpa_version: "2027-01-v1", dpa_accepted_at: "2026-12-03T09:00:00Z", dpa_accepted_by: "u-deniz" })];
    await open();
    expect(await screen.findByText("2027-01-v1 · 3 Ara 2026 · Onaylayan: Deniz Kaya")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Onayla" })).toBeNull();
  });
});

describe("shortcut setting", () => {
  it("opens the list with ? and not while typing", async () => {
    await open();
    fireEvent.keyDown(screen.getByLabelText("Kurum adı"), { key: "?" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(document.body, { key: "?" });
    expect(screen.getByRole("dialog", { name: "Klavye kısayolları" })).toBeTruthy();
  });

  it("is switched off and remembered", async () => {
    await open("coordinator");
    fireEvent.click(screen.getByRole("switch", { name: "Klavye kısayolları" }));
    fireEvent.keyDown(document.body, { key: "?" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("pc.display") ?? "{}")).toMatchObject({ hasShortcuts: false });
    click("Sıkı");
    expect(JSON.parse(window.localStorage.getItem("pc.display") ?? "{}")).toEqual({ density: "compact", hasShortcuts: false });
  });
});
