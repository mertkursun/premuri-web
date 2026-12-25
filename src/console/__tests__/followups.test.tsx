import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureDownloads } from "./downloads";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, detailJson, memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { setPatientArea } = await import("../services/teams");
const { fetchWorkPhones, setWorkPhone } = await import("../services/workPhones");
const { logExport } = await import("../services/exportAudit");

const SQL = Object.values(import.meta.glob<string>("../../../../premuri/supabase/migrations/20270120000006_*.sql", { query: "?raw", import: "default", eager: true })).join("\n");
const DIRECTORY = [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }, { member_id: "m-burak", full_name: "Burak Tuna", email: "burak@kurum.com.tr" }];

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
  fake.state.rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : DIRECTORY);
  fake.state.rpcs.org_staff_work_phones = () => [{ member_id: "m-selin", work_phone: "+905325550101" }];
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("eski", "caregiver", { status: "offboarded" })];
  fake.state.tables.org_patients = [patientRow("1", "Ayten Demir", { area_label: "Moda" }), patientRow("2", "Fatma Koç", { area_label: "2. kat" })];
  fake.state.tables.org_group_consents = [consentRow("1")];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("follow-up services", () => {
  it("calls the functions with the names and parameters of the migration", async () => {
    fake.state.rpcs.org_set_patient_area = () => ({ org_patient_id: "p-1", status: "saved", area_label: "3. kat" });
    fake.state.rpcs.org_set_member_work_phone = ({ p_work_phone }) => ({ member_id: "m-selin", status: p_work_phone ? "saved" : "cleared", work_phone: p_work_phone ?? null });
    fake.state.rpcs.org_log_export = () => null;
    expect(await setPatientArea("p-1", "3. kat")).toEqual({ ok: true, data: { orgPatientId: "p-1", status: "saved", areaLabel: "3. kat" } });
    expect(await fetchWorkPhones("o1")).toEqual({ ok: true, data: [{ memberId: "m-selin", workPhone: "+905325550101" }] });
    expect(await setWorkPhone("m-selin", "+905325550199")).toEqual({ ok: true, data: { memberId: "m-selin", status: "saved", workPhone: "+905325550199" } });
    expect(await setWorkPhone("m-selin", null)).toEqual({ ok: true, data: { memberId: "m-selin", status: "cleared", workPhone: null } });
    expect(await logExport("o1", "bulk_skipped", 2)).toEqual({ ok: true, data: true });
    expect(fake.state.calls).toEqual([
      { name: "org_set_patient_area", args: { p_org_patient_id: "p-1", p_area_label: "3. kat" } },
      { name: "org_staff_work_phones", args: { p_org_id: "o1" } },
      { name: "org_set_member_work_phone", args: { p_member_id: "m-selin", p_work_phone: "+905325550199" } },
      { name: "org_set_member_work_phone", args: { p_member_id: "m-selin", p_work_phone: null } },
      { name: "org_log_export", args: { p_org_id: "o1", p_kind: "bulk_skipped", p_count: 2 } },
    ]);
    if (SQL === "") return;
    for (const call of fake.state.calls) {
      const params = new RegExp(`function public\\.${call.name}\\s*\\(([^)]*)\\)`).exec(SQL)?.[1];
      expect(params, call.name).toBeDefined();
      for (const param of Object.keys(call.args as object)) expect(params, `${call.name}.${param}`).toContain(param);
    }
    expect(SQL).toContain("p_kind not in ('visits', 'audit', 'bulk_skipped')");
    for (const status of ["'saved'", "'cleared'", "'unchanged'"]) expect(SQL).toContain(status);
  });

  it("refuses an answer of a shape nobody agreed on", async () => {
    fake.state.rpcs.org_set_patient_area = () => ({ org_patient_id: "p-1", status: "saved", area_label: "3. kat", org_id: "o1" });
    expect((await setPatientArea("p-1", "3. kat")).ok).toBe(false);
    fake.state.rpcs.org_set_patient_area = () => ({ org_patient_id: "p-1", status: "deleted", area_label: null });
    expect((await setPatientArea("p-1", "")).ok).toBe(false);
    fake.state.rpcs.org_set_patient_area = () => ({ org_patient_id: "p-1", status: "unchanged", area_label: null });
    expect(await setPatientArea("p-1", "")).toEqual({ ok: true, data: { orgPatientId: "p-1", status: "unchanged", areaLabel: null } });
    fake.state.rpcs.org_staff_work_phones = () => [{ member_id: "m-selin", work_phone: "+905325550101", email: "selin@kurum.com.tr" }];
    expect((await fetchWorkPhones("o1")).ok).toBe(false);
    fake.state.rpcs.org_staff_work_phones = () => [{ member_id: "m-selin", work_phone: null }];
    expect((await fetchWorkPhones("o1")).ok).toBe(false);
    fake.state.rpcs.org_set_member_work_phone = () => ({ member_id: "m-selin", status: "saved", work_phone: 5325550101 });
    expect((await setWorkPhone("m-selin", "+905325550101")).ok).toBe(false);
  });
});

describe("patient edit dialog: region / unit", () => {
  const PAGE = "/console/patients/g-1";
  const open = async (role: "owner" | "manager" | "coordinator") => {
    await renderConsole(PAGE, role);
    await screen.findByText(/SE-1 · Moda/);
    click("Hasta kaydını düzenle");
    return within(screen.getByRole("dialog"));
  };

  it.each(["owner", "manager"] as const)("lets a %s change the area through its own function", async (role) => {
    fake.state.rpcs.org_set_patient_area = ({ p_area_label }) => ({ org_patient_id: "p-1", status: "saved", area_label: p_area_label });
    const dialog = await open(role);
    const field = dialog.getByLabelText("Bölge / birim") as HTMLInputElement;
    expect(field.value).toBe("Moda");
    expect(field.maxLength).toBe(40);
    expect([...document.querySelectorAll("#patient-area-options option")].map((item) => item.getAttribute("value"))).toEqual(["2. kat", "Moda"]);
    type("Bölge / birim", "  3.  kat ");
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_set_patient_area")).toEqual([{ p_org_patient_id: "p-1", p_area_label: "3. kat" }]));
    expect(fake.state.writes).toEqual([]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("clears the area with an empty text, and says a refusal in words", async () => {
    fake.state.rpcs.org_set_patient_area = () => {
      throw new DbError("AREA_TOO_LONG");
    };
    const dialog = await open("owner");
    type("Bölge / birim", "");
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    expect(await dialog.findByText("Bölge / birim en çok 40 karakter olabilir. Daha kısa bir ad yazın.")).toBeTruthy();
    expect(fake.callsOf("org_set_patient_area")).toEqual([{ p_org_patient_id: "p-1", p_area_label: "" }]);
    expect(dialog.getByLabelText("Bölge / birim").getAttribute("aria-invalid")).toBe("true");
    fake.state.rpcs.org_set_patient_area = () => {
      throw new DbError("NOT_ALLOWED", "42501");
    };
    type("Bölge / birim", "Kanat B");
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    expect(await dialog.findByText("Bu işlem için yetkiniz yok. Kurum sahibine ya da yöneticinize başvurun.")).toBeTruthy();
  });

  it("says that the contract ended when the server refuses the area for it", async () => {
    fake.state.rpcs.org_set_patient_area = () => {
      throw new DbError("ORG_CONTRACT_INACTIVE");
    };
    const dialog = await open("owner");
    type("Bölge / birim", "Kanat B");
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    expect(await dialog.findByText("Kurum sözleşmesi etkin değil. Kurum sahibi Premuri ile iletişime geçmeli.")).toBeTruthy();
    expect(dialog.getByLabelText("Bölge / birim").getAttribute("aria-invalid")).not.toBe("true");
    expect((dialog.getByLabelText("Bölge / birim") as HTMLInputElement).value).toBe("Kanat B");
  });

  it("shows the area to a coordinator without a field, and never calls the function", async () => {
    const dialog = await open("coordinator");
    expect(dialog.queryByLabelText("Bölge / birim")).toBeNull();
    expect(dialog.getByText("Moda")).toBeTruthy();
    expect(dialog.getByText("Bölge / birim alanını kurum sahibi ve yöneticiler değiştirir.")).toBeTruthy();
    type("Adres (isteğe bağlı)", "Moda Caddesi 12");
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(fake.state.writes.length).toBe(1));
    expect(fake.callsOf("org_set_patient_area")).toEqual([]);
  });
});

describe("staff member page: work phone", () => {
  const PAGE = "/console/staff/m-selin";
  const field = async () => (await screen.findByLabelText("Telefon numarası")) as HTMLInputElement;

  it.each(["owner", "manager"] as const)("shows the number to a %s and saves a new one as E.164", async (role) => {
    fake.state.rpcs.org_set_member_work_phone = ({ p_work_phone }) => ({ member_id: "m-selin", status: "saved", work_phone: p_work_phone });
    await renderConsole(PAGE, role);
    expect((await field()).value).toBe("+905325550101");
    expect(fake.callsOf("org_staff_work_phones")).toEqual([{ p_org_id: "o1" }]);
    type("Telefon numarası", "0532 555 01 99");
    click("Telefonu kaydet");
    expect(await screen.findByText("Numarayı ülke koduyla girin, örneğin +90 216 555 01 23.")).toBeTruthy();
    expect((await field()).getAttribute("aria-invalid")).toBe("true");
    expect(fake.callsOf("org_set_member_work_phone")).toEqual([]);
    type("Telefon numarası", "+90 532 555 01 99");
    click("Telefonu kaydet");
    await waitFor(() => expect(fake.callsOf("org_set_member_work_phone")).toEqual([{ p_member_id: "m-selin", p_work_phone: "+905325550199" }]));
    expect(await screen.findByText("Selin Akın için iş telefonu kaydedildi.")).toBeTruthy();
  });

  it("clears the number when the field is saved empty, and says a refusal in words", async () => {
    let isRefused = true;
    fake.state.rpcs.org_set_member_work_phone = () => {
      if (isRefused) throw new DbError("NOT_FOUND");
      return { member_id: "m-selin", status: "cleared", work_phone: null };
    };
    await renderConsole(PAGE);
    await field();
    type("Telefon numarası", "");
    click("Telefonu kaydet");
    expect(await screen.findByText("Bu kayıt artık yok. Sayfayı yenileyip listeyi kontrol edin.")).toBeTruthy();
    isRefused = false;
    click("Telefonu kaydet");
    expect(await screen.findByText("Selin Akın için iş telefonu silindi.")).toBeTruthy();
    expect(fake.callsOf("org_set_member_work_phone")).toEqual([{ p_member_id: "m-selin", p_work_phone: null }, { p_member_id: "m-selin", p_work_phone: null }]);
  });

  it("says that the contract ended when the server refuses the number for it, and shows no number when none comes back", async () => {
    fake.state.rpcs.org_staff_work_phones = () => [];
    fake.state.rpcs.org_set_member_work_phone = () => {
      throw new DbError("ORG_CONTRACT_INACTIVE");
    };
    await renderConsole(PAGE);
    /* An empty answer is "no number", not a failed read: the field is there, empty. */
    expect((await field()).value).toBe("");
    type("Telefon numarası", "+90 532 555 01 99");
    click("Telefonu kaydet");
    expect(await screen.findByText("Kurum sözleşmesi etkin değil. Kurum sahibi Premuri ile iletişime geçmeli.")).toBeTruthy();
    expect((await field()).getAttribute("aria-invalid")).not.toBe("true");
  });

  it("is neither read nor shown for a coordinator", async () => {
    await renderConsole(PAGE, "coordinator");
    expect(await screen.findByText("Bu sayfaya erişiminiz yok")).toBeTruthy();
    expect(screen.queryByLabelText("Telefon numarası")).toBeNull();
    await renderConsole("/console/staff", "coordinator");
    await renderConsole("/console/patients/g-1", "coordinator");
    await screen.findByText(/SE-1 · Moda/);
    expect(fake.callsOf("org_staff_work_phones")).toEqual([]);
    expect(fake.callsOf("org_set_member_work_phone")).toEqual([]);
  });

  it("is not offered for somebody who left", async () => {
    await renderConsole("/console/staff/m-eski");
    await screen.findByRole("heading", { name: "Kurumdaki rolü" });
    expect(screen.queryByLabelText("Telefon numarası")).toBeNull();
    expect(fake.callsOf("org_staff_work_phones")).toEqual([]);
  });
});

describe("bulk assignment: the skipped pairs as an audited file", () => {
  const SKIPPED = [{ member_id: "m-selin", group_id: "g-2", code: "PLAN_LIMIT_CAREGIVERS", limit: 12, current: 12 }, { member_id: "m-burak", group_id: "g-2", code: "SOMETHING_NEW" }];
  const candidate = (id: string, name: string) => ({ org_patient_id: `p-${id}`, group_id: `g-${id}`, display_name: name, external_ref: `SE-${id}`, area_label: null, status: "active", has_consent: true, caregiver_count: 3, caregiver_limit: 12, team_ids: [] });
  const toResult = async () => {
    fake.state.tables.care_group_members = [];
    fake.state.rpcs.console_assign_candidates = () => ({ is_truncated: false, candidates: [candidate("1", "Ayten Demir"), candidate("2", "Fatma Koç")] });
    fake.state.rpcs.org_bulk_assign = ({ p_dry_run }) => (p_dry_run ? { dry_run: true, assigned: 1, already: 1, to_assign: [{ member_id: "m-selin", group_id: "g-1" }], skipped: SKIPPED } : { dry_run: false, assigned: 1, already: 1, skipped: SKIPPED });
    await renderConsole("/console/staff/assign");
    for (const name of [/Selin Akın/, /Burak Tuna/, /Ayten Demir/, /Fatma Koç/]) fireEvent.click(await screen.findByRole("option", { name }));
    click("Önizle");
    fireEvent.click(await screen.findByRole("button", { name: "1 atamayı yap" }));
    await screen.findByText(/2 çift atlandı/);
    click("Atlananları indir (CSV)");
    return within(screen.getByRole("dialog"));
  };

  it("writes the audit row first, then hands the file over", async () => {
    const downloads = captureDownloads();
    const order: string[] = [];
    fake.state.rpcs.org_log_export = () => {
      order.push(`logged with ${downloads.files.length} files`);
      return null;
    };
    const dialog = await toResult();
    expect(dialog.getByText("Atlanan 2 çift, nedenleriyle birlikte indirilecek.")).toBeTruthy();
    expect(dialog.getByText(/denetim kaydına/)).toBeTruthy();
    expect(downloads.files).toEqual([]);
    expect(fake.callsOf("org_log_export")).toEqual([]);
    fireEvent.click(dialog.getByRole("button", { name: "İndir" }));
    await waitFor(() => expect(downloads.files.length).toBe(1));
    expect(order).toEqual(["logged with 0 files"]);
    expect(fake.callsOf("org_log_export")).toEqual([{ p_org_id: "o1", p_kind: "bulk_skipped", p_count: 2 }]);
    expect(downloads.files[0]?.name).toBe("toplu-atama-atlananlar.csv");
    expect(await downloads.read()).toContain("Selin Akın;Fatma Koç");
  });

  it.each([["NOT_ALLOWED", "42501", "Bu işlem için yetkiniz yok. Kurum sahibine ya da yöneticinize başvurun."], ["BOOM", "XX000", /dosya oluşturulmadı/]] as const)("downloads nothing when the audit row cannot be written (%s)", async (message, code, text) => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => {
      throw new DbError(message, code);
    };
    const dialog = await toResult();
    fireEvent.click(dialog.getByRole("button", { name: "İndir" }));
    expect(await dialog.findByText(text)).toBeTruthy();
    expect(fake.callsOf("org_log_export").length).toBe(1);
    expect(downloads.files).toEqual([]);
  });
});
