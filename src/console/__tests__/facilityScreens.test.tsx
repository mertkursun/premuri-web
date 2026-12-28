import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";
import { minutesAgo } from "./rows";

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

describe("bed map", () => {
  it("shows every bed by its state and moves a resident through the dialog", async () => {
    fake.state.rpcs.org_resident_move = () => ({ stay_id: "s-9" });
    await renderConsole(FACILITY_PATHS.beds);
    expect(await screen.findByText("Ayten Demir")).toBeTruthy();
    expect(document.querySelectorAll('.pc-bed[data-state="free"]')).toHaveLength(1);
    expect(document.querySelectorAll('.pc-bed[data-state="reserved"]')).toHaveLength(1);
    expect(document.querySelectorAll('.pc-bed[data-state="out"]')).toHaveLength(1);
    click("Ayten Demir adlı sakini taşı");
    click("Sakini taşı");
    expect(await screen.findAllByText("Bu alan gerekli.")).toHaveLength(2);
    expect(fake.callsOf("org_resident_move")).toEqual([]);
    choose("Yeni yatak", "b-3");
    choose("Taşıma nedeni", "care_need");
    click("Sakini taşı");
    await waitFor(() => expect(lastCall("org_resident_move")).toEqual({ p_org_patient_id: "p-1", p_bed_id: "b-3", p_reason_code: "care_need" }));
  });

  it("keeps the dialog open and says so when the bed was taken meanwhile", async () => {
    fake.state.rpcs.org_resident_move = () => { throw new DbError("FACILITY_BED_OCCUPIED"); };
    await renderConsole(FACILITY_PATHS.beds);
    await screen.findByText("Ayten Demir");
    click("Ayten Demir adlı sakini taşı");
    choose("Yeni yatak", "b-3");
    choose("Taşıma nedeni", "other");
    click("Sakini taşı");
    expect(await screen.findByText("Bu yatak az önce doldu. Başka bir boş yatak seçin.")).toBeTruthy();
  });
});

describe("structure", () => {
  it("adds a unit with the next sort order", async () => {
    fake.state.rpcs.org_unit_save = () => ({ unit_id: "un-3" });
    await renderConsole(FACILITY_PATHS.structure);
    await screen.findByRole("heading", { name: "1. Kat" });
    click("Birim ekle");
    click("Kaydet");
    expect(await screen.findByText("Bu alan gerekli.")).toBeTruthy();
    type("Birim adı", "  Bahçe Katı ");
    choose("Birim türü", "block");
    click("Kaydet");
    await waitFor(() => expect(lastCall("org_unit_save")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_name: "Bahçe Katı", p_kind: "block", p_default_care_level: null, p_sort_order: 2 }));
  });

  it("does not offer to delete a bed somebody lies in", async () => {
    await renderConsole(FACILITY_PATHS.structure);
    await screen.findByText("Ayten Demir");
    click("101 · A yatağını sil");
    expect(await screen.findByText("Burada Ayten Demir kalıyor. Silmeden önce sakini başka bir yatağa taşıyın.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yatağı sil" })).toBeNull();
  });

  it("shows the demo notice when the server refuses a write", async () => {
    fake.state.rpcs.org_structure_delete = () => { throw new DbError("ORG_DEMO_READ_ONLY"); };
    await renderConsole(FACILITY_PATHS.structure);
    await screen.findByText("Ayten Demir");
    click("102 · A yatağını sil");
    click("Yatağı sil");
    expect(await screen.findByText("Demo kurumunda değişiklik kaydedilmez.")).toBeTruthy();
    expect(lastCall("org_structure_delete")).toEqual({ p_kind: "bed", p_id: "b-3" });
  });
});

describe("facility settings", () => {
  it("validates, then sends the patch", async () => {
    fake.state.rpcs.org_facility_update = () => ({ facility_id: "f1" });
    await renderConsole(FACILITY_PATHS.settings);
    await screen.findByLabelText("Tesis adı");
    type("Tur saatleri", "8, 25:00");
    click("Kaydet");
    expect(await screen.findByText(/Saatleri SS:DD biçiminde/)).toBeTruthy();
    expect(fake.callsOf("org_facility_update")).toEqual([]);
    type("Tur saatleri", "20:00, 08:00 14:00");
    type("Ruhsatlı kapasite", "42");
    click("Kaydet");
    expect(await screen.findByText("Tesis ayarları kaydedildi.")).toBeTruthy();
    expect(lastCall("org_facility_update")).toEqual({ p_facility_id: "f1", p_patch: { name: "Çınar Huzurevi", capacity: 42, license_ref: "HZ-34-112", round_times: ["08:00", "14:00", "20:00"], round_grace_min: 60 } });
  });
});

describe("residents", () => {
  it("lists by door plate, counts the tabs and filters the missing birth years", async () => {
    await renderConsole(FACILITY_PATHS.residents);
    expect(await screen.findByRole("button", { name: "Ayten Demir" })).toBeTruthy();
    expect(fake.callsOf("org_facility_residents")).toHaveLength(1);
    click(/Doğum yılı eksik \(1\)/);
    expect(screen.queryByRole("button", { name: "Ayten Demir" })).toBeNull();
    expect(screen.getByRole("button", { name: "Zehra Kılıç" })).toBeTruthy();
  });

  it("keeps the care level locked without consent and corrects the birth year", async () => {
    fake.state.rpcs.org_resident_update = () => ({ org_patient_id: "p-2" });
    await renderConsole(FACILITY_PATHS.residents);
    click(await screen.findByRole("button", { name: "Zehra Kılıç" }).then(() => "Zehra Kılıç"));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/Rıza beklendiği için bakım kayıtları kapalı/)).toBeTruthy();
    expect((dialog.getByLabelText("Bakım düzeyi") as HTMLInputElement).disabled).toBe(true);
    fireEvent.change(dialog.getByLabelText("Doğum yılı"), { target: { value: "1890" } });
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    expect(await dialog.findByText(/Doğum yılını dört haneli yazın/)).toBeTruthy();
    fireEvent.change(dialog.getByLabelText("Doğum yılı"), { target: { value: "1941" } });
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(lastCall("org_resident_update")).toEqual({ p_org_patient_id: "p-2", p_patch: { birth_year: 1941, gender: "female" } }));
  });

  it("shows an empty state with the way in", async () => {
    fake.state.rpcs.org_facility_residents = () => [];
    await renderConsole(FACILITY_PATHS.residents);
    expect(await screen.findByText("Henüz sakin yok")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Sakin kabul et" }).length).toBeGreaterThan(0);
  });

  it("offers a retry when the list cannot be read", async () => {
    fake.state.rpcs.org_facility_residents = () => { throw new DbError("down", "08006"); };
    await renderConsole(FACILITY_PATHS.residents);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("admission", () => {
  it("walks identity, relative, consent and bed, then writes resident, relative and consent", async () => {
    fake.state.rpcs.org_resident_admit = () => ({ org_patient_id: "p-9", group_id: "g-9" });
    fake.state.rpcs.org_resident_contact_save = () => ({ contact_id: "c-1" });
    fake.state.rpcs.org_attest_consent = () => "consent-1";
    await renderConsole(`${FACILITY_PATHS.admit}?bed=b-3`);
    await screen.findByLabelText("Sakinin adı soyadı");
    click("Devam et");
    expect(await screen.findByText("Bu alan gerekli.")).toBeTruthy();
    type("Sakinin adı soyadı", "Nermin Şahin");
    type("Doğum yılı", "1938");
    click("Devam et");
    type("Adı soyadı", "Işıl Şahin");
    type("Telefon", "+90 532 123 45 67");
    click("Devam et");
    await screen.findByText("Rıza nasıl alınacak?");
    click("Devam et");
    expect(await screen.findByText("Belgenin numarasını ya da adını yazın.")).toBeTruthy();
    type("Belge numarası ya da adı", "RZ-2026-118");
    type("İmza tarihi", "2026-12-20");
    click("Devam et");
    expect(((await screen.findByLabelText("Yatak")) as HTMLSelectElement).value).toBe("b-3");
    click("Sakini kabul et");
    expect(await screen.findByText("Rıza kaydedildi ve sakin kabul edildi.")).toBeTruthy();
    expect(lastCall("org_resident_admit")).toEqual({ p_facility_id: "f1", p_display_name: "Nermin Şahin", p_birth_year: 1938, p_gender: null, p_care_level: null, p_bed_id: "b-3", p_external_ref: null });
    expect(lastCall("org_resident_contact_save")).toMatchObject({ p_org_patient_id: "p-9", p_full_name: "Işıl Şahin" });
    expect(lastCall("org_attest_consent")).toEqual({ p_group_id: "g-9", p_document_ref: "RZ-2026-118", p_signed_on: "2026-12-20", p_subject: "patient" });
  });

  it("says which follow-up failed and keeps the resident", async () => {
    fake.state.rpcs.org_resident_admit = () => ({ org_patient_id: "p-9", group_id: "g-9" });
    fake.state.rpcs.org_create_family_invite = () => { throw new DbError("ORG_BUSY"); };
    await renderConsole(FACILITY_PATHS.admit);
    type(await screen.findByLabelText("Sakinin adı soyadı").then(() => "Sakinin adı soyadı"), "Nermin Şahin");
    click("Devam et");
    click("Devam et");
    fireEvent.click(await screen.findByLabelText(/Uygulamadan/));
    click("Devam et");
    await screen.findByLabelText("Yatak");
    click("Sakini kabul et");
    expect(await screen.findByText(/rıza adımı tamamlanamadı/, {}, { timeout: 8000 })).toBeTruthy();
    expect(screen.getByText('Sakin "Rıza bekleniyor" durumunda kaydedildi.')).toBeTruthy();
    expect(fake.callsOf("org_resident_contact_save")).toEqual([]);
  }, 12_000);

  it("is not open to a coordinator", async () => {
    await renderConsole(FACILITY_PATHS.admit, "coordinator");
    await screen.findByText("Tesis", { selector: ".pc-rail__heading" });
    expect(screen.queryByLabelText("Sakinin adı soyadı")).toBeNull();
  });
});

describe("unit staff", () => {
  it("assigns and removes with one check box, and says how many shifts went with it", async () => {
    fake.state.rpcs.org_unit_staff_assign = () => ({ unit_id: "un-2" });
    fake.state.rpcs.org_unit_staff_remove = () => ({ shifts_cancelled: 2 });
    await renderConsole(FACILITY_PATHS.unitStaff);
    fireEvent.click(await screen.findByLabelText("Burak Er: 2. Kat birimine ata"));
    await waitFor(() => expect(lastCall("org_unit_staff_assign")).toEqual({ p_unit_id: "un-2", p_member_id: "m-burak" }));
    await waitFor(() => expect((screen.getByLabelText("Selin Akın: 1. Kat birimine ata") as HTMLInputElement).disabled).toBe(false));
    expect((screen.getByLabelText("Selin Akın: 1. Kat birimine ata") as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByLabelText("Selin Akın: 1. Kat birimine ata"));
    expect(await screen.findByText("Kişinin bu birimdeki 2 planlı vardiyası iptal edildi.")).toBeTruthy();
    expect(lastCall("org_unit_staff_remove")).toEqual({ p_unit_id: "un-1", p_member_id: "m-selin" });
  });

  it("asks before it writes a capability", async () => {
    fake.state.rpcs.org_staff_set_capabilities = () => ({ member_id: "m-selin" });
    await renderConsole(FACILITY_PATHS.unitStaff);
    click(await screen.findByLabelText("Selin Akın için yetkinlikleri düzenle").then(() => "Selin Akın için yetkinlikleri düzenle"));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("switch", { name: /İlaç uygulayabilir/ }));
    fireEvent.click(dialog.getByRole("button", { name: "Devam et" }));
    expect(dialog.getByText("Açılıyor: İlaç uygulayabilir")).toBeTruthy();
    expect(fake.callsOf("org_staff_set_capabilities")).toEqual([]);
    fireEvent.click(dialog.getByRole("button", { name: "Yetkinlikleri kaydet" }));
    await waitFor(() => expect(lastCall("org_staff_set_capabilities")).toMatchObject({ p_member_id: "m-selin", p_capabilities: { can_administer_meds: true, can_lead_shift: false } }));
  });

  it("lets a coordinator assign but not change titles", async () => {
    await renderConsole(FACILITY_PATHS.unitStaff, "coordinator");
    expect((await screen.findAllByLabelText(/: 2\. Kat birimine ata$/)).length).toBe(2);
    expect(screen.queryByLabelText(/için unvan$/)).toBeNull();
    expect(screen.queryByText("Koordinatör kapsamı")).toBeNull();
    expect(fake.state.reads).not.toContain("org_member_units");
  });
});

describe("roster", () => {
  it("adds a shift from a template and says an overlap next to the template", async () => {
    let isFirst = true;
    fake.state.rpcs.org_unit_shift_create = () => {
      if (isFirst) { isFirst = false; throw new DbError("ORG_SHIFT_OVERLAP"); }
      return { shift_id: "sh-1" };
    };
    await renderConsole(`${FACILITY_PATHS.roster}?week=2026-12-21`);
    click(await screen.findByLabelText(/Selin Akın için .*22.* gününe vardiya ekle/).then((button) => button.getAttribute("aria-label") ?? ""));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Vardiyayı ekle" }));
    expect(await dialog.findByText("Selin Akın için bu saatlerde başka bir vardiya var.")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Vardiyayı ekle" }));
    await waitFor(() => expect(fake.callsOf("org_unit_shift_create")).toHaveLength(2));
    expect(lastCall("org_unit_shift_create")).toEqual({ p_unit_id: "un-1", p_member_id: "m-selin", p_starts_at: "2026-12-22T05:00:00.000Z", p_ends_at: "2026-12-22T13:00:00.000Z", p_template_id: "tp-1", p_is_lead: false });
  });

  it("warns on a day without health staff and copies the previous week", async () => {
    fake.state.tables.org_unit_shifts = [{ id: "sh-1", org_id: "o1", unit_id: "un-1", caregiver_user_id: "u-selin", caregiver_name_snapshot: "Selin Akın", template_id: "tp-1", starts_at: "2026-12-22T05:00:00Z", ends_at: "2026-12-22T13:00:00Z", is_lead: true, status: "scheduled" }];
    fake.state.rpcs.org_unit_week_copy = () => ({ created: 3, skipped: [{ shift_id: "sh-0", reason: "overlap" }] });
    await renderConsole(`${FACILITY_PATHS.roster}?week=2026-12-21`);
    expect((await screen.findByText("08:00–16:00")).closest(".pc-roster__shift")?.textContent).toBe("Gündüz 08:00–16:00");
    expect(screen.getAllByText("Kimse yok")).toHaveLength(6);
    expect(screen.getAllByText("Yok")).toHaveLength(7);
    click("Önceki haftayı kopyala");
    click("Haftayı kopyala");
    expect(await screen.findByText("3 vardiya eklendi. 1 vardiya atlandı.")).toBeTruthy();
    expect(lastCall("org_unit_week_copy")).toEqual({ p_unit_id: "un-1", p_from: "2026-12-14", p_to: "2026-12-21" });
  });
});

describe("duty sessions", () => {
  beforeEach(() => {
    fake.state.tables.org_duty_sessions = [{ id: "d-1", org_id: "o1", unit_id: "un-1", user_id: "u-selin", user_name_snapshot: "Selin Akın", shift_id: null, started_at: minutesAgo(30), ended_at: null, is_offline: true, status: "open", org_unit_shifts: null }];
  });

  it("lists the sessions of the range with their marks", async () => {
    await renderConsole(FACILITY_PATHS.duty);
    expect(await screen.findByText("Selin Akın")).toBeTruthy();
    expect(screen.getByText("Plansız")).toBeTruthy();
    expect(screen.getByText("Çevrimdışı kaydedildi")).toBeTruthy();
  });

  it("downloads nothing when the server does not write the audit row", async () => {
    await renderConsole(FACILITY_PATHS.duty);
    await screen.findByText("Selin Akın");
    click("CSV indir");
    fireEvent.submit((await screen.findByRole("dialog")).querySelector("form") as HTMLFormElement);
    await waitFor(() => expect(lastCall("org_log_export")).toMatchObject({ p_org_id: "o1", p_kind: "duty_sessions", p_count: 1 }));
    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Selin Akın")).toBeTruthy();
    expect(download).not.toHaveBeenCalled();
  });

  it("downloads once the audit row is written", async () => {
    fake.state.rpcs.org_log_export = () => true;
    await renderConsole(FACILITY_PATHS.duty);
    await screen.findByText("Selin Akın");
    click("CSV indir");
    fireEvent.submit((await screen.findByRole("dialog")).querySelector("form") as HTMLFormElement);
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(String(download.mock.calls[0]?.[1])).toContain("Selin Akın");
  });
});

describe("no facility yet", () => {
  it("lets the owner create one and tells a coordinator who can", async () => {
    fake.state.tables.org_facilities = [];
    fake.state.rpcs.org_facility_create = () => ({ facility_id: "f2" });
    await renderConsole(FACILITY_PATHS.board);
    expect(await screen.findByText("Henüz tesis tanımlanmadı")).toBeTruthy();
    click("Tesis ekle");
    type("Tesis adı", "Ihlamur Bakımevi");
    type("Ruhsatlı kapasite", "24");
    click("Tesisi ekle");
    await waitFor(() => expect(lastCall("org_facility_create")).toMatchObject({ p_org_id: "o1", p_name: "Ihlamur Bakımevi", p_capacity: 24 }));
    cleanup();
    await renderConsole(FACILITY_PATHS.board, "coordinator");
    expect(await screen.findByText(/Tesisi kurum sahibi ya da yönetici ekler/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tesis ekle" })).toBeNull();
  });
});
