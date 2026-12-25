import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureDownloads } from "./downloads";
import { createFake } from "./fakeSupabase";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");

const entry = (id: number, action: string, over: Record<string, unknown> = {}) => ({ id, org_id: "o1", actor_user_id: "u-deniz", actor_role: "manager", org_patient_id: null, action, detail: {}, occurred_at: `2026-12-${String(10 + (id % 10)).padStart(2, "0")}T07:41:07.000Z`, ...over });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T08:00:00Z") });
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.verify_org_access_log = () => ({ ok: true, checked: 18431, first_bad_id: null });
  fake.state.tables.org_members = [memberRow("deniz", "manager"), memberRow("me", "owner")];
  fake.state.tables.member_profiles = [{ id: "u-deniz", full_name: "Deniz Kaya" }, { id: "u-me", full_name: "Ayşe Er" }];
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
  fake.state.tables.org_access_log = [
    entry(18431, "view_group", { org_patient_id: "p-1" }),
    entry(18430, "visit_correct", { org_patient_id: "p-9", detail: { fields: ["check_out_at", "status"], visit_id: "v9", new_key: "x" } }),
    entry(18429, "settings_change", { actor_user_id: "u-me", actor_role: "owner", detail: { fields: ["name"] } }),
    entry(18428, "brand_new_action", { actor_user_id: null, actor_role: "system" }),
  ];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const open = async (role: "owner" | "manager" = "owner") => {
  await renderConsole("/console/audit", role);
  await screen.findByText("#18.431");
};

describe("audit log", () => {
  it("is closed to coordinators and reads nothing", async () => {
    await renderConsole("/console/audit", "coordinator");
    expect(await screen.findByText("Bu sayfaya erişiminiz yok")).toBeTruthy();
    expect(fake.state.reads).not.toContain("org_access_log");
  });

  it("shows seconds, people and patients by name, and never drops an unknown action", async () => {
    await open("manager");
    const row = within(screen.getByText("#18.431").closest("tr") as HTMLElement);
    expect(row.getByText("11 Ara 2026 10:41:07")).toBeTruthy();
    expect(row.getByText("Deniz Kaya")).toBeTruthy();
    expect(row.getByText("Hatice Yıldırım")).toBeTruthy();
    expect(row.getByText("Hasta detayını açtı")).toBeTruthy();
    expect(screen.getByText("brand_new_action")).toBeTruthy();
    expect(within(screen.getByText("#18.428").closest("tr") as HTMLElement).getByText("Sistem")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /sil|düzenle/i })).toBeNull();
  });

  it("opens the details, unknown keys included", async () => {
    await open();
    const button = screen.getByRole("button", { name: "#18.430 numaralı kaydın ayrıntısı" });
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("check_out_at, status")).toBeTruthy();
    expect(screen.getByText("new_key")).toBeTruthy();
  });

  it("filters by person, action and range on the server's rows", async () => {
    await open();
    type("Kişi", "u-me");
    await waitFor(() => expect(screen.getAllByRole("rowheader")).toHaveLength(1));
    type("İşlem", "export_pdf");
    expect(await screen.findByText("Süzgece uyan kayıt yok")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Süzgeçleri temizle" })[0] as HTMLElement);
    await waitFor(() => expect(screen.getAllByRole("rowheader")).toHaveLength(4));
    type("Tarih aralığı", "lastMonth");
    expect(await screen.findByText("Süzgece uyan kayıt yok")).toBeTruthy();
  });

  it("reads older pages by record number", async () => {
    fake.state.tables.org_access_log = Array.from({ length: 70 }, (_, i) => entry(1000 - i, "view_dashboard"));
    await renderConsole("/console/audit");
    fireEvent.click(await screen.findByRole("button", { name: "Daha eski kayıtlar" }));
    expect(await screen.findByText("70 kayıt gösteriliyor")).toBeTruthy();
    expect(new Set(screen.getAllByRole("rowheader").map((cell) => cell.closest("tr")?.textContent)).size).toBeGreaterThan(9);
    expect(screen.queryByRole("button", { name: "Daha eski kayıtlar" })).toBeNull();
  });

  it("says when older records did not arrive, keeps the rows and reads them on retry (E61)", async () => {
    fake.state.tables.org_access_log = Array.from({ length: 70 }, (_, i) => entry(1000 - i, "view_dashboard"));
    await renderConsole("/console/audit");
    const older = await screen.findByRole("button", { name: "Daha eski kayıtlar" });
    const shown = screen.getAllByRole("rowheader").length;
    fake.state.failing.add("org_access_log");
    fireEvent.click(older);
    const alert = within(await screen.findByRole("alert"));
    expect(screen.getAllByRole("rowheader").length).toBe(shown);
    fake.state.failing.delete("org_access_log");
    fireEvent.click(alert.getByRole("button", { name: "Yeniden dene" }));
    expect(await screen.findByText("70 kayıt gösteriliyor")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("chain check", () => {
  it("reports a whole chain with the number of records", async () => {
    await open();
    expect(await screen.findByText(/^Zincir doğrulandı · .* · 18431 kayıt$/)).toBeTruthy();
    expect(fake.callsOf("verify_org_access_log")[0]).toMatchObject({ p_org_id: "o1", p_from: "2020-01-01T00:00:00Z" });
    click("Yeniden doğrula");
    await waitFor(() => expect(fake.callsOf("verify_org_access_log")).toHaveLength(2));
  });

  it("raises an alert for a broken chain and leads to the record", async () => {
    fake.state.rpcs.verify_org_access_log = () => ({ ok: false, checked: 3, first_bad_id: 18430 });
    await open();
    expect((await screen.findByRole("alert")).textContent).toContain("#18.430 numaralı kayıtta zincir kırık");
    type("İşlem", "view_group");
    click("Kırık kaydı göster");
    await waitFor(() => expect(document.querySelector("tr[data-broken]")?.textContent).toContain("#18.430"));
    expect(screen.queryByText("#18.431")).toBeNull();
  });
});

describe("audit CSV", () => {
  it("downloads nothing when the audit row is refused", async () => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => {
      throw new Error("insert failed");
    };
    await open();
    click("CSV indir");
    click("İndir");
    expect(await screen.findByText(/denetim kaydına yazılamadığı için dosya oluşturulmadı/)).toBeTruthy();
    expect(downloads.files).toEqual([]);
  });

  it("logs the export, then writes real names instead of you", async () => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => null;
    await open();
    click("CSV indir");
    click("İndir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(fake.callsOf("org_log_export")).toEqual([{ p_org_id: "o1", p_kind: "audit", p_count: 4 }]);
    const text = await downloads.read();
    expect(text).toContain("18429;13 Ara 2026".replace("13", "19"));
    expect(text).toContain("Ayşe Er");
    expect(text).not.toContain("Siz;");
  });

  it("downloads nothing without the audit row", async () => {
    const downloads = captureDownloads();
    await open();
    click("CSV indir");
    click("İndir");
    expect(await screen.findByText(/dosya oluşturulmadı/)).toBeTruthy();
    expect(downloads.files).toEqual([]);
  });
});

describe("the chain check after hash version 2", () => {
  it("reads a refusal as missing permission, not as a broken chain", async () => {
    fake.state.rpcs.verify_org_access_log = () => {
      throw Object.assign(new Error("NOT_ALLOWED"), { code: "42501" });
    };
    await open();
    expect(await screen.findByText(/Bu işlem için yetkiniz yok/)).toBeTruthy();
    expect(screen.queryByText(/kırık/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Yeniden doğrula" })).toBeNull();
  });

  it("names the new actions", async () => {
    fake.state.tables.org_access_log?.push(entry(18427, "consent_grant", { actor_role: "family", actor_user_id: "u-fam", detail: { method: "in_app" } }), entry(18426, "patient_update", { detail: { fields: ["address_line"] } }));
    await open();
    expect(within(screen.getByText("#18.427").closest("tr") as HTMLElement).getByText("Aile üyesi")).toBeTruthy();
    expect(within(screen.getByText("#18.427").closest("tr") as HTMLElement).getByText("Rıza verdi")).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Hasta kaydını düzenledi" })).toBeTruthy();
  });
});

describe("details by action", () => {
  it("explains the number written when someone joins as the family access held before", async () => {
    fake.state.tables.org_access_log = [entry(1, "staff_join", { detail: { count: 2 } }), entry(2, "family_seat_remove", { detail: { role: "viewer" } }), entry(3, "export_csv", { detail: { count: 7 } })];
    await renderConsole("/console/audit");
    (await screen.findAllByRole("button", { name: /numaralı kaydın ayrıntısı$/ })).forEach((button) => fireEvent.click(button));
    expect(screen.getByRole("rowheader", { name: "Personelin aile erişimi kaldırıldı" })).toBeTruthy();
    expect(screen.getByText("Önceden var olan aile erişimi").nextSibling?.textContent).toBe("2");
    expect(screen.getByText("Sayı").nextSibling?.textContent).toBe("7");
  });
});

/* 20270110000025/28: rows of the mobile app. */
describe("mobile rows", () => {
  const rows = () => [
    entry(6, "view_mobile", { actor_role: "caregiver", org_patient_id: "p-1", detail: { member_id: "m-deniz", kinds: ["medications", "vitals", "brand_new"], source: "app" } }),
    entry(5, "view_mobile", { actor_role: "caregiver", org_patient_id: "p-1", detail: { member_id: "m-deniz", kinds: ["doses"], source: "cache", client_at: "2026-12-12T03:15:00Z" } }),
    entry(4, "group_open_mobile", { actor_role: "caregiver", org_patient_id: "p-1", detail: { member_id: "m-deniz" } }),
    entry(3, "staff_step_enroll", { detail: { member_id: "m-deniz" } }),
    entry(2, "staff_step_reset", { detail: { member_id: "m-deniz" } }),
    entry(1, "staff_step_confirm", { actor_user_id: "u-me", detail: { member_id: "m-deniz" } }),
  ];
  const rowOf = (id: number) => within(screen.getByText(`#${id}`).closest("tr") as HTMLElement);
  const show = async () => {
    fake.state.tables.org_access_log = rows();
    await renderConsole("/console/audit");
    await screen.findByText("#6");
  };

  it("tell the server's record from the app's word, with the kinds in words", async () => {
    await show();
    expect(rowOf(6).getByText(/^İlaçlar, Ölçümler, brand_new/)).toBeTruthy();
    expect(rowOf(6).getByText("Uygulama bildirdi")).toBeTruthy();
    expect(rowOf(5).getByText("Çevrimdışı görüntüleme")).toBeTruthy();
    expect(rowOf(4).getByText("Sunucu kaydı")).toBeTruthy();
    expect(rowOf(1).queryByText(/kaydı$|bildirdi$/)).toBeNull();
    expect(screen.getByText(/başka bir kayda bakılmadığını kanıtlamaz/)).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Personelin telefonunu onayladı" })).toBeTruthy();
    fireEvent.click(rowOf(5).getByRole("button"));
    expect(screen.getByText("Telefonun saati").nextSibling?.textContent).toBe("12 Ara 2026 06:15:00");
    expect(screen.getByText("Kaynak").nextSibling?.textContent).toBe("Uygulama bildirdi, çevrimdışı görüntüleme");
    expect(screen.getByText("Personel no").nextSibling?.textContent).toBe("Deniz Kaya · m-deniz");
  });

  it("can be filtered; without such rows the page says nothing about them", async () => {
    await show();
    type("İşlem", "view_mobile");
    await waitFor(() => expect(screen.getAllByRole("rowheader")).toHaveLength(2));
    cleanup();
    fake.state.tables.org_access_log = [entry(1, "view_group")];
    await renderConsole("/console/audit");
    await screen.findByText("#1");
    expect(screen.queryByText(/kanıtlamaz/)).toBeNull();
  });

  it("carry the same words and the warning into the CSV", async () => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => null;
    await show();
    click("CSV indir");
    click("İndir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    const lines = (await downloads.read()).split("\r\n");
    expect(lines[0]).toContain("Dayanak");
    expect(lines[1]).toMatch(/Uygulama bildirdi; başka kayda bakılmadığını kanıtlamaz.*Görüntülenen türler: İlaçlar, Ölçümler, brand_new/);
    expect(lines[2]).toMatch(/çevrimdışı görüntüleme\).*Telefonun saati: 12 Ara 2026 06:15:00/);
    expect(lines[3]).toContain("Sunucu kaydı");
  });
});

describe("the chain, month by month", () => {
  it("starts each month at the last record of the one before, and counts no record twice", async () => {
    const at = (id: number, occurred_at: string) => entry(id, "view_dashboard", { occurred_at });
    const log = [at(4, "2026-12-02T10:00:00.123456Z"), at(3, "2026-10-20T10:00:00Z"), at(2, "2026-10-05T10:00:00Z"), at(1, "2026-09-30T23:59:00Z")];
    fake.state.tables.org_access_log = log;
    fake.state.rpcs.verify_org_access_log = ({ p_from, p_to }) => ({ ok: true, first_bad_id: null, checked: log.filter((row) => String(row.occurred_at) >= String(p_from) && String(row.occurred_at) < String(p_to)).length });
    await renderConsole("/console/audit");
    expect(await screen.findByText(/^Zincir doğrulandı · .* · 4 kayıt$/)).toBeTruthy();
    expect(fake.callsOf("verify_org_access_log").map((call) => [(call as { p_from: string }).p_from, (call as { p_to: string }).p_to])).toEqual([
      ["2020-01-01T00:00:00Z", "2026-10-01T00:00:00.000Z"],
      ["2026-09-30T23:59:00Z", "2026-11-01T00:00:00.000Z"],
      ["2026-10-20T10:00:00Z", "2026-12-01T00:00:00.000Z"],
      ["2026-10-20T10:00:00Z", "2026-12-23T08:01:00.000Z"],
    ]);
  });

  it("stops at the first broken month; a part that cannot be read is no verified chain", async () => {
    fake.state.tables.org_access_log = [entry(2, "view_dashboard"), entry(1, "view_dashboard", { occurred_at: "2026-10-01T10:00:00Z" })];
    fake.state.rpcs.verify_org_access_log = () => ({ ok: false, checked: 0, first_bad_id: 1 });
    await renderConsole("/console/audit");
    expect((await screen.findByRole("alert")).textContent).toContain("#1 numaralı kayıtta zincir kırık");
    expect(fake.callsOf("verify_org_access_log")).toHaveLength(1);
    cleanup();
    let calls = 0;
    fake.state.rpcs.verify_org_access_log = () => {
      calls += 1;
      if (calls === 2) throw new Error("timeout");
      return { ok: true, checked: 1, first_bad_id: null };
    };
    await renderConsole("/console/audit");
    expect(await screen.findByRole("button", { name: "Yeniden doğrula" })).toBeTruthy();
    expect(screen.queryByText(/^Zincir doğrulandı/)).toBeNull();
  });
});

describe("cancelled invites", () => {
  it.each(["staff_step_reset", "staff_unassign", "staff_offboard", "family_person_remove"])("are counted under their own name in %s, on the screen and in the CSV", async (action) => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => null;
    fake.state.tables.org_access_log = [entry(1, action, { detail: { member_id: "m-deniz", count: 3 } })];
    await renderConsole("/console/audit");
    fireEvent.click(await screen.findByRole("button", { name: "#1 numaralı kaydın ayrıntısı" }));
    if (action === "family_person_remove") expect(screen.getByRole("rowheader", { name: "Kişi hasta grubundan çıkarıldı" })).toBeTruthy();
    expect(screen.getByText("İptal edilen davet").nextSibling?.textContent).toBe("3");
    click("CSV indir");
    click("İndir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(await downloads.read()).toContain("İptal edilen davet: 3");
  });
});

/* 20270110000025/28 */
describe("people and groups that are gone", () => {
  it("shortens the account number on the screen only, and names the system", async () => {
    const downloads = captureDownloads();
    const person = "3f2b8c1a-9d4e-4f6a-8b7c-1234567890ab";
    fake.state.rpcs.org_log_export = () => null;
    fake.state.tables.org_access_log = [
      entry(2, "group_purge", { actor_user_id: null, actor_role: "system", detail: {} }),
      entry(1, "family_person_remove", { detail: { person_id: person, role: "viewer", count: 0 } }),
    ];
    await renderConsole("/console/audit");
    fireEvent.click(await screen.findByRole("button", { name: "#1 numaralı kaydın ayrıntısı" }));
    expect(screen.getByText("Çıkarılan kişinin hesap no").nextSibling?.textContent).toBe("3f2b8c1a…");
    const purge = within(screen.getByRole("rowheader", { name: "Kimsenin kalmadığı grup, bakım kayıtlarıyla kalıcı olarak silindi" }).closest("tr") as HTMLElement);
    expect(purge.getByText("Sistem")).toBeTruthy();
    click("CSV indir");
    click("İndir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    const csv = await downloads.read();
    expect(csv).toContain(`Çıkarılan kişinin hesap no: ${person}`);
    expect(csv).toMatch(/Sistem.*Kimsenin kalmadığı grup/);
  });
});

/* 20270120000001: the actions of the gap plan. */
describe("actions of the gap plan", () => {
  it("names each one and still shows an action it does not know as the server wrote it", async () => {
    const labels: Record<string, string> = {
      team_change: "Ekibi değiştirdi", staff_bulk_assign: "Toplu atama yaptı", staff_bulk_unassign: "Toplu atama kaldırdı", patient_import: "Hastaları dosyadan içe aktardı",
      staff_load_read: "Personel iş yükünü görüntüledi", notify_rules_change: "Bildirim kurallarını değiştirdi", on_call_change: "Nöbetçi koordinatörü değiştirdi",
      contacts_read: "İletişim bilgilerini görüntüledi", emergency_line_change: "Acil durum hattını değiştirdi", org_logo_change: "Kurum logosunu değiştirdi",
    };
    fake.state.tables.org_access_log = [...Object.keys(labels).map((action, index) => entry(index + 1, action)), entry(99, "action_of_tomorrow")];
    await renderConsole("/console/audit");
    expect(await screen.findByRole("rowheader", { name: "action_of_tomorrow" })).toBeTruthy();
    for (const [action, label] of Object.entries(labels)) {
      expect(screen.getByRole("rowheader", { name: label }), action).toBeTruthy();
      expect(screen.queryByRole("rowheader", { name: action })).toBeNull();
    }
    expect(screen.getByRole("option", { name: "Bildirim kurallarını değiştirdi" })).toBeTruthy();
  });
});
