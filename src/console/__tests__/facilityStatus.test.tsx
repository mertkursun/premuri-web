import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { residentRow, seedFacility } from "./facilityRows";
import { minutesAgo } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
const { endsStay, nextStatuses, STATUS_NOTE_MAX } = await import("../lib/facility/residents");
const { isOverrun } = await import("../lib/facility/duty");
const { isMismatched, mismatchCount } = await import("../lib/facility/mar");
const { RESIDENT_STATUSES } = await import("../types/facility");

const lastCall = (name: string) => fake.callsOf(name).at(-1);
const openStatus = async (name: string, role: "owner" | "manager" | "coordinator" = "owner") => {
  await renderConsole(FACILITY_PATHS.residents, role);
  fireEvent.click(await screen.findByRole("button", { name }));
  fireEvent.click(await screen.findByRole("button", { name: "Durumu değiştir" }));
  return within(await screen.findByRole("dialog", { name: `${name}: durumu değiştir` }));
};
const optionsOf = (dialog: ReturnType<typeof within>) => [...(dialog.getByLabelText("Yeni durum") as HTMLSelectElement).options].map((option) => option.textContent);
const pick = (dialog: ReturnType<typeof within>, value: string) => fireEvent.change(dialog.getByLabelText("Yeni durum"), { target: { value } });

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
  fake.state.rpcs.org_resident_set_status = ({ p_status }) => ({ status: "ok", resident_status: p_status });
});
afterEach(cleanup);

describe("the next statuses (mirror of the server's table)", () => {
  it("follows org_resident_next_statuses for owner and manager", () => {
    expect(nextStatuses("admitted", "manager")).toEqual(["on_leave", "in_hospital", "missing", "discharged", "deceased"]);
    expect(nextStatuses("on_leave", "owner")).toEqual(["admitted", "in_hospital", "missing", "discharged", "deceased"]);
    expect(nextStatuses("in_hospital", "owner")).toEqual(["admitted", "missing", "discharged", "deceased"]);
    expect(nextStatuses("missing", "manager")).toEqual(["admitted", "in_hospital", "discharged", "deceased"]);
    expect(nextStatuses("pending_consent", "manager")).toEqual(["admitted", "discharged"]);
    for (const status of ["applicant", "waitlisted", "discharged"] as const) expect(nextStatuses(status, "owner")).toEqual([]);
  });

  it("offers a coordinator absences and the way back only", () => {
    expect(nextStatuses("admitted", "coordinator")).toEqual(["on_leave", "in_hospital", "missing"]);
    expect(nextStatuses("in_hospital", "coordinator")).toEqual(["admitted", "missing"]);
    expect(nextStatuses("pending_consent", "coordinator")).toEqual([]);
  });

  it("lets only the owner take a death back", () => {
    expect(nextStatuses("deceased", "owner")).toEqual(["admitted"]);
    expect(nextStatuses("deceased", "manager")).toEqual([]);
    expect(nextStatuses("deceased", "coordinator")).toEqual([]);
  });

  it("knows which statuses end the stay", () => {
    expect(RESIDENT_STATUSES.filter(endsStay)).toEqual(["discharged", "deceased"]);
    expect(STATUS_NOTE_MAX).toBe(280);
  });
});

describe("changing a resident's status", () => {
  it("offers the allowed statuses, sends the choice with the note and reads the lists again", async () => {
    const dialog = await openStatus("Ayten Demir");
    expect(dialog.getByText("Şimdiki durum: Tesiste")).toBeTruthy();
    expect(optionsOf(dialog)).toEqual(["Durum seçin", "İzinde", "Hastanede", "Kayıp", "Ayrıldı", "Vefat etti"]);
    fireEvent.click(dialog.getByRole("button", { name: "Durumu değiştir" }));
    expect(await dialog.findByText("Bu alan gerekli.")).toBeTruthy();
    expect(fake.callsOf("org_resident_set_status")).toEqual([]);
    pick(dialog, "on_leave");
    fireEvent.change(dialog.getByLabelText("Not (isteğe bağlı)"), { target: { value: "  Kızının evinde, pazar dönecek " } });
    expect(dialog.queryByText(/yatağı boşalır/)).toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Durumu değiştir" }));
    await waitFor(() => expect(lastCall("org_resident_set_status")).toEqual({ p_org_patient_id: "p-1", p_status: "on_leave", p_note: "Kızının evinde, pazar dönecek" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(fake.callsOf("org_facility_residents").length).toBe(2));
  });

  it("says that the bed is freed before a stay is ended, and sends no empty note", async () => {
    const dialog = await openStatus("Ayten Demir", "manager");
    pick(dialog, "discharged");
    expect(dialog.getByText(/Sakinin kaydı kapanır ve yatağı boşalır/)).toBeTruthy();
    pick(dialog, "deceased");
    expect(dialog.getByText(/vefat olarak kapanır ve yatağı boşalır/)).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Vefatı kaydet ve yatağı boşalt" }));
    await waitFor(() => expect(lastCall("org_resident_set_status")).toEqual({ p_org_patient_id: "p-1", p_status: "deceased", p_note: null }));
  });

  it("shows a coordinator only what a coordinator may do, and no action where there is none", async () => {
    const dialog = await openStatus("Ayten Demir", "coordinator");
    expect(optionsOf(dialog)).toEqual(["Durum seçin", "İzinde", "Hastanede", "Kayıp"]);
    cleanup();
    await renderConsole(FACILITY_PATHS.residents, "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Zehra Kılıç" }));
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "Durumu değiştir" })).toBeNull();
  });

  it("offers the way back to a resident who is away", async () => {
    fake.state.rpcs.org_facility_residents = () => [residentRow("1", "Ayten Demir", ["1", "A", "1", "101"], { status: "in_hospital" })];
    const dialog = await openStatus("Ayten Demir", "coordinator");
    expect(optionsOf(dialog)).toEqual(["Durum seçin", "Tesiste", "Kayıp"]);
  });

  it.each([
    ["RESIDENT_STATUS_INVALID", "P0001", /Sakin bu duruma geçirilemiyor/],
    ["RESIDENT_NOT_FOUND", "P0001", /Bu sakin bulunamadı/],
    ["NOTE_TOO_LONG", "P0001", /./],
    ["ORG_CONSENT_REQUIRED", "P0001", /./],
    ["ORG_DEMO_READ_ONLY", "P0001", /./],
    ["NOT_ALLOWED", "42501", /./],
    ["FACILITY_DISABLED", "P0001", /./],
  ] as const)("keeps the dialog open and explains %s in words", async (code, dbCode, text) => {
    fake.state.rpcs.org_resident_set_status = () => { throw new DbError(code, dbCode); };
    const dialog = await openStatus("Ayten Demir");
    pick(dialog, "missing");
    fireEvent.click(dialog.getByRole("button", { name: "Durumu değiştir" }));
    const alert = await dialog.findByRole("alert");
    expect(alert.textContent).toMatch(text);
    /* A code the console knows has a text of its own: never the raw code, never the generic line with a database code. */
    expect(alert.textContent).not.toContain(code);
    expect(alert.querySelector(".pc-notice__code")).toBeNull();
  });

  it("falls back to the generic text for an answer nobody knows", async () => {
    fake.state.rpcs.org_resident_set_status = () => { throw new DbError("boom", "XX000"); };
    const dialog = await openStatus("Ayten Demir");
    pick(dialog, "missing");
    fireEvent.click(dialog.getByRole("button", { name: "Durumu değiştir" }));
    expect((await dialog.findByRole("alert")).querySelector(".pc-notice__code")).toBeTruthy();
  });

  it("stays calm on a server that does not have the function yet, and keeps facility mode", async () => {
    delete fake.state.rpcs.org_resident_set_status;
    const dialog = await openStatus("Ayten Demir");
    pick(dialog, "on_leave");
    fireEvent.click(dialog.getByRole("button", { name: "Durumu değiştir" }));
    expect(await dialog.findByText(/Durum değişikliği bu sunucuda henüz açılmadı/)).toBeTruthy();
    expect(dialog.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Tesis", { selector: ".pc-rail__heading" })).toBeTruthy();
    expect(fake.callsOf("org_facility_residents")).toHaveLength(1);
  });
});

describe("a duty session past its planned end", () => {
  const session = (over: Record<string, unknown> = {}) => ({ endedAt: null, status: "open" as const, plannedEnd: "2026-12-27T08:00:00Z", ...over });
  const NOW = new Date("2026-12-27T10:00:00Z");

  it("is an open session whose plan ended before now", () => {
    expect(isOverrun(session(), NOW)).toBe(true);
    expect(isOverrun(session({ plannedEnd: "2026-12-27T12:00:00Z" }), NOW)).toBe(false);
    expect(isOverrun(session({ plannedEnd: null }), NOW)).toBe(false);
    expect(isOverrun(session({ endedAt: "2026-12-27T08:05:00Z", status: "completed" }), NOW)).toBe(false);
    expect(isOverrun(session({ endedAt: "2026-12-27T08:05:00Z", status: "auto_closed" }), NOW)).toBe(false);
  });

  const dutyRow = (id: string, ends: string, over: Record<string, unknown> = {}) => ({ id, org_id: "o1", unit_id: "un-1", user_id: "u-selin", user_name_snapshot: "Selin Akın", shift_id: "s-1", started_at: minutesAgo(45), ended_at: null, is_offline: false, status: "open", org_unit_shifts: { starts_at: minutesAgo(50), ends_at: ends }, ...over });

  it("is marked in the duty list instead of 'running'", async () => {
    fake.state.tables.org_duty_sessions = [dutyRow("d-1", minutesAgo(10))];
    await renderConsole(FACILITY_PATHS.duty);
    expect(await screen.findByText("Planlanan süre doldu")).toBeTruthy();
    expect(screen.queryByText("Sürüyor")).toBeNull();
  });

  it("leaves a session inside its plan as running", async () => {
    fake.state.tables.org_duty_sessions = [dutyRow("d-1", minutesAgo(-120))];
    await renderConsole(FACILITY_PATHS.duty);
    expect(await screen.findByText("Sürüyor")).toBeTruthy();
    expect(screen.queryByText("Planlanan süre doldu")).toBeNull();
  });

  it("is marked in the board's on-duty list too", async () => {
    fake.state.tables.org_duty_sessions = [dutyRow("d-1", minutesAgo(10))];
    await renderConsole(FACILITY_PATHS.board);
    const list = within((await screen.findByRole("heading", { name: "Şu an vardiyada" })).closest("section") as HTMLElement);
    expect(await list.findByText("Planlanan süre doldu")).toBeTruthy();
  });
});

describe("a controlled medication whose book and stock differ", () => {
  it("counts the server's flag and a gap the numbers show", () => {
    const med = (currentQuantity: number | null, balance: number | null, isStockDifferent = false) => ({ currentQuantity, balance, isStockDifferent });
    expect(isMismatched(med(18, 20))).toBe(true);
    expect(isMismatched(med(20, 20))).toBe(false);
    expect(isMismatched(med(null, 20))).toBe(false);
    expect(isMismatched(med(null, null, true))).toBe(true);
    expect(mismatchCount([med(18, 20), med(20, 20), med(5, 25, true)])).toBe(2);
  });
});
