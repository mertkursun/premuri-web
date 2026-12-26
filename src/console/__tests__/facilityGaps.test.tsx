import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { facilityRow, overviewRow, seedFacility, unitRow } from "./facilityRows";
import { minutesAgo } from "./rows";

/* The screens of the gaps the server closed in 20270201000013 and …14 (CARE-HOME-API §2, §3, §5, §10). */
let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const download = vi.fn();
vi.mock("../lib/download", async (original) => ({ ...(await original<typeof import("../lib/download")>()), downloadCsv: download }));
const { renderConsole, click, type } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");

const choose = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const lastCall = (name: string) => fake.callsOf(name).at(-1);

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
  download.mockReset();
});
afterEach(cleanup);

describe("duty sessions: shifts nobody started", () => {
  beforeEach(() => {
    fake.state.tables.org_duty_sessions = [{ id: "d-1", org_id: "o1", unit_id: "un-1", user_id: "u-selin", user_name_snapshot: "Selin Akın", shift_id: null, started_at: minutesAgo(30), ended_at: null, is_offline: false, status: "open", org_unit_shifts: null }];
    fake.state.rpcs.org_duty_missed_shifts = () => [
      { shift_id: "sh-7", unit_id: "un-1", caregiver_user_id: "u-burak", starts_at: minutesAgo(120), ends_at: minutesAgo(-360) },
      { shift_id: "sh-8", unit_id: "un-2", caregiver_user_id: "u-gone", starts_at: minutesAgo(200), ends_at: minutesAgo(-280) },
    ];
  });

  it("lists them with the mark, a name from the staff list and a neutral label without one", async () => {
    await renderConsole(FACILITY_PATHS.duty);
    expect(await screen.findByText("Burak Er")).toBeTruthy();
    expect(screen.getByText("Bir ekip arkadaşınız")).toBeTruthy();
    expect(screen.getAllByText("Başlatılmadı")).toHaveLength(2);
    expect(lastCall("org_duty_missed_shifts")).toMatchObject({ p_facility_id: "f1" });
  });

  it("writes them to the CSV and counts them in the audit row", async () => {
    fake.state.rpcs.org_log_export = () => true;
    await renderConsole(FACILITY_PATHS.duty);
    await screen.findByText("Burak Er");
    click("CSV indir");
    fireEvent.submit((await screen.findByRole("dialog")).querySelector("form") as HTMLFormElement);
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(lastCall("org_log_export")).toEqual({ p_org_id: "o1", p_kind: "duty_sessions", p_count: 3 });
    const file = String(download.mock.calls[0]?.[1]);
    expect(file).toContain("Burak Er");
    expect(file).toContain("Başlatılmadı");
  });

  it("keeps the sessions and says so when that list cannot be read", async () => {
    delete fake.state.rpcs.org_duty_missed_shifts;
    await renderConsole(FACILITY_PATHS.duty);
    expect(await screen.findByText("Selin Akın")).toBeTruthy();
    expect(await screen.findByText(/Başlatılmayan vardiyalar okunamadı/)).toBeTruthy();
    expect(screen.queryByText("Başlatılmadı")).toBeNull();
    /* Facility mode stays: a server without the function is not a server without the mode. */
    expect(screen.getByText("Tesis", { selector: ".pc-rail__heading" })).toBeTruthy();
  });
});

describe("unit form: care level and service type", () => {
  beforeEach(() => {
    fake.state.tables.org_units = [unitRow("1", "1. Kat", { default_care_level: "Yarı bağımlı", service_type: "care", ratio_limit: 10 }), unitRow("2", "2. Kat", { service_type: "residential", ratio_limit: 15 })];
    fake.state.rpcs.org_unit_save = () => ({ unit_id: "un-1" });
    fake.state.rpcs.org_unit_set_service_type = () => null;
  });

  it("clears the stored care level with an empty text and writes a changed service type", async () => {
    await renderConsole(FACILITY_PATHS.structure);
    await screen.findByRole("heading", { name: "1. Kat" });
    click("1. Kat birimini düzenle");
    expect(((await screen.findByLabelText("Varsayılan bakım düzeyi")) as HTMLInputElement).value).toBe("Yarı bağımlı");
    type("Varsayılan bakım düzeyi", "");
    await screen.findByLabelText("Hizmet türü");
    choose("Hizmet türü", "residential");
    click("Kaydet");
    await waitFor(() => expect(lastCall("org_unit_set_service_type")).toEqual({ p_unit_id: "un-1", p_service_type: "residential" }));
    expect(lastCall("org_unit_save")).toMatchObject({ p_unit_id: "un-1", p_default_care_level: "" });
  });

  it("leaves the service type alone when it was not changed", async () => {
    await renderConsole(FACILITY_PATHS.structure);
    await screen.findByRole("heading", { name: "1. Kat" });
    click("1. Kat birimini düzenle");
    type("Varsayılan bakım düzeyi", "Tam bağımlı");
    click("Kaydet");
    await waitFor(() => expect(lastCall("org_unit_save")).toMatchObject({ p_default_care_level: "Tam bağımlı" }));
    expect(fake.callsOf("org_unit_set_service_type")).toEqual([]);
  });
});

describe("facility settings: kind, daily times, modules", () => {
  it("shows what is stored, validates the times and sends the four keys", async () => {
    fake.state.tables.org_facilities = [facilityRow({ kind: "care_center", seen_deadline: "11:00:00", night_check_time: "23:00:00", module_overrides: { assisted: { fluid: true } } })];
    fake.state.rpcs.org_facility_update = () => null;
    await renderConsole(FACILITY_PATHS.settings);
    expect(((await screen.findByLabelText("Gece kontrol saati")) as HTMLInputElement).value).toBe("23:00");
    const assisted = within(screen.getByRole("group", { name: "Destekli profili için aç" }));
    expect((assisted.getByLabelText("Sıvı takibi") as HTMLInputElement).checked).toBe(true);
    /* An open module is not offered: full care has fluid tracking by default. */
    expect(within(screen.getByRole("group", { name: "Tam bakım profili için aç" })).queryByLabelText("Sıvı takibi")).toBeNull();
    type("Gece kontrol saati", "25:00");
    click("Tür ve saatleri kaydet");
    expect(await screen.findByText("Saati SS:DD biçiminde yazın.")).toBeTruthy();
    expect(fake.callsOf("org_facility_update")).toEqual([]);
    type("Gece kontrol saati", "22:30");
    choose("Tesis türü", "rest_home");
    fireEvent.click(assisted.getByLabelText("Sıvı takibi"));
    fireEvent.click(within(screen.getByRole("group", { name: "Bağımsız profili için aç" })).getByLabelText("İyiyim"));
    click("Tür ve saatleri kaydet");
    expect(await screen.findByText("Tesis türü ve saatler kaydedildi.")).toBeTruthy();
    expect(lastCall("org_facility_update")).toEqual({ p_facility_id: "f1", p_patch: { kind: "rest_home", seen_deadline: "11:00", night_check_time: "22:30", module_overrides: { independent: { checkin: true } } } });
  });

  it("offers a retry when the columns cannot be read, and keeps the first form", async () => {
    await renderConsole(FACILITY_PATHS.settings);
    expect(await screen.findByLabelText("Tesis adı")).toBeTruthy();
    expect(await within(screen.getByRole("region", { name: "Tesis türü ve günlük saatler" })).findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("resident card: care profile, wander risk, family view, check-in alert", () => {
  const care = (id: string, over: Record<string, unknown> = {}) => ({ org_patient_id: id, care_profile: "full_care", wander_risk: false, notify_family_on_sos: false, family_view: "summary", checkin_enabled: false, ...over });
  const openCard = async (name: string) => {
    click(await screen.findByRole("button", { name }).then(() => name));
    return within(await screen.findByRole("dialog"));
  };
  beforeEach(() => {
    fake.state.tables.org_residents = [care("p-1"), care("p-2")];
    fake.state.rpcs.org_resident_update = () => null;
  });

  it("shows the profile read only, writes the wander switch, and no longer offers family on SOS", async () => {
    await renderConsole(FACILITY_PATHS.residents);
    const dialog = await openCard("Ayten Demir");
    expect(await dialog.findByText("Tam bakım")).toBeTruthy();
    fireEvent.click(dialog.getByRole("switch", { name: "Kaybolma riski" }));
    await waitFor(() => expect(lastCall("org_resident_update")).toEqual({ p_org_patient_id: "p-1", p_patch: { wander_risk: true } }));
    await waitFor(() => expect(dialog.getByRole("switch", { name: "Kaybolma riski" }).getAttribute("aria-checked")).toBe("true"));
    /* Stored by the server, read by nothing: hidden until the server implements it. */
    expect(dialog.queryByRole("switch", { name: /SOS/ })).toBeNull();
    expect(dialog.queryByText(/SOS'ta aileye/)).toBeNull();
  });

  it("explains the three family levels and writes the chosen one only on save", async () => {
    await renderConsole(FACILITY_PATHS.residents);
    const dialog = await openCard("Ayten Demir");
    const group = within(await dialog.findByRole("group", { name: "Ailenin uygulamada görebildikleri" }));
    expect(group.getAllByRole("radio").map((radio) => (radio as HTMLInputElement).value)).toEqual(["none", "summary", "full"]);
    expect((group.getByRole("radio", { name: /^Özet/ }) as HTMLInputElement).checked).toBe(true);
    expect(group.getByText("Aile hiçbir sağlık kaydını görmez.")).toBeTruthy();
    expect(group.getByText(/Günlük özet henüz yayında değil/)).toBeTruthy();
    expect(group.getByText(/salt okunur görür/)).toBeTruthy();
    const save = dialog.getByRole("button", { name: "Aile görünümünü kaydet" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(group.getByRole("radio", { name: /^Tam görünüm/ }));
    expect(fake.callsOf("org_resident_update")).toEqual([]);
    fireEvent.click(save);
    await waitFor(() => expect(lastCall("org_resident_update")).toEqual({ p_org_patient_id: "p-1", p_patch: { family_view: "full" } }));
    await waitFor(() => expect(save.disabled).toBe(true));
    expect(dialog.queryByText(/Bağımsız sakinde/)).toBeNull();
  });

  it("writes the check-in alert switch on its own and reads the stored values", async () => {
    fake.state.tables.org_residents = [care("p-1", { care_profile: "independent", family_view: "none", checkin_enabled: true }), care("p-2")];
    await renderConsole(FACILITY_PATHS.residents);
    const dialog = await openCard("Ayten Demir");
    const toggle = await dialog.findByRole("switch", { name: "Kaçan İyiyim uyarısı" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect((dialog.getByRole("radio", { name: /^Kapalı/ }) as HTMLInputElement).checked).toBe(true);
    expect(dialog.getByText(/Bağımsız sakinde bu karar sakinin kendisine aittir/)).toBeTruthy();
    fireEvent.click(toggle);
    await waitFor(() => expect(lastCall("org_resident_update")).toEqual({ p_org_patient_id: "p-1", p_patch: { checkin_enabled: false } }));
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("false"));
  });

  it("says so when the server refuses for a missing consent", async () => {
    fake.state.rpcs.org_resident_update = () => {
      throw new DbError("ORG_CONSENT_REQUIRED");
    };
    await renderConsole(FACILITY_PATHS.residents);
    const dialog = await openCard("Ayten Demir");
    const toggle = await dialog.findByRole("switch", { name: "Kaçan İyiyim uyarısı" });
    fireEvent.click(toggle);
    expect(await dialog.findByText(/rızası henüz yok/)).toBeTruthy();
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });

  it("locks the care controls without consent, and the family controls for a coordinator", async () => {
    await renderConsole(FACILITY_PATHS.residents, "coordinator");
    const dialog = await openCard("Ayten Demir");
    expect(((await dialog.findByRole("switch", { name: "Kaybolma riski" })) as HTMLButtonElement).disabled).toBe(false);
    expect((dialog.getByRole("switch", { name: "Kaçan İyiyim uyarısı" }) as HTMLButtonElement).disabled).toBe(true);
    expect((dialog.getByRole("radio", { name: /^Tam görünüm/ }) as HTMLInputElement).disabled).toBe(true);
    expect(dialog.getAllByText("Bu ayarları kurum sahibi ya da yönetici değiştirir.").length).toBeGreaterThan(0);
    expect(dialog.queryByRole("button", { name: "Aile görünümünü kaydet" })).toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Kapat" }));
    cleanup();
    await renderConsole(FACILITY_PATHS.residents);
    const pending = await openCard("Zehra Kılıç");
    expect(((await pending.findByRole("switch", { name: "Kaybolma riski" })) as HTMLButtonElement).disabled).toBe(true);
    expect((pending.getByRole("switch", { name: "Kaçan İyiyim uyarısı" }) as HTMLButtonElement).disabled).toBe(true);
    expect((pending.getByRole("radio", { name: /^Özet/ }) as HTMLInputElement).disabled).toBe(true);
    expect(fake.callsOf("org_resident_update")).toEqual([]);
  });
});

describe("roster: ratio warning", () => {
  const shift = (id: string, user: string, from: string, to: string) => ({ id, org_id: "o1", unit_id: "un-1", caregiver_user_id: user, caregiver_name_snapshot: null, template_id: null, starts_at: from, ends_at: to, is_lead: false, status: "scheduled" });
  beforeEach(() => {
    fake.state.tables.org_unit_staff = [{ org_id: "o1", unit_id: "un-1", org_member_id: "m-selin" }, { org_id: "o1", unit_id: "un-1", org_member_id: "m-burak" }];
    fake.state.tables.org_unit_shifts = [shift("sh-1", "u-selin", "2026-12-22T05:00:00Z", "2026-12-22T13:00:00Z"), shift("sh-2", "u-burak", "2026-12-22T09:00:00Z", "2026-12-22T17:00:00Z")];
    fake.state.rpcs.org_facility_overview = () => [overviewRow(null), overviewRow(["1", "1. Kat"], { residents_present: 24 }), overviewRow(["2", "2. Kat"])];
  });

  it("warns when one person on shift has more residents than the unit's limit", async () => {
    fake.state.tables.org_units = [unitRow("1", "1. Kat", { service_type: "care", ratio_limit: 10 }), unitRow("2", "2. Kat", { service_type: "care", ratio_limit: 10 })];
    await renderConsole(`${FACILITY_PATHS.roster}?week=2026-12-21`);
    expect(await screen.findByText(/Aynı anda 1 kişi: personel başına 24 sakin, sınır 10/)).toBeTruthy();
    expect(screen.getByText(/Bu birimde sınır personel başına 10 sakindir\./)).toBeTruthy();
  });

  it("shows no warning under the limit", async () => {
    fake.state.tables.org_units = [unitRow("1", "1. Kat", { service_type: "residential", ratio_limit: 30 }), unitRow("2", "2. Kat")];
    await renderConsole(`${FACILITY_PATHS.roster}?week=2026-12-21`);
    await screen.findByText(/Bu birimde sınır personel başına 30 sakindir\./);
    expect(screen.queryByText(/Aynı anda/)).toBeNull();
  });
});
