import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
const { careAddress, careGap, residentGap, withGaps, planRowsInput, isReviewDayOk, archivedOnApproval, emptyRow } = await import("../lib/facility/careGap");
const { planItemPayload, parsePlanVersions } = await import("../services/facility/carePlanVersions");

const last = (name: string) => fake.callsOf(name).at(-1);
const counts = (over: Record<string, unknown> = {}) => ({ planned: 3, done: 3, partial: 0, refused: 0, not_done: 0, ...over });
const careDay = (residents: unknown[]) => ({ facility_id: "f1", day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", units: [{ unit_id: "un-1", unit_name: "1. Kat", residents }] });
const resident = (id: string, name: string, nutrition: Record<string, unknown>) => ({ org_patient_id: id, display_name: name, room_name: "101", bed_label: "A", status: "admitted", categories: { nutrition: counts(nutrition), hygiene: counts(), mobilization: counts(), fluid: counts({ total_ml: 900, target_ml: 1500 }) }, logs: [] });
const ayten = resident("p-1", "Ayten Demir", { done: 1 });
const refusing = resident("p-2", "Hasan Kara", { done: 2, refused: 1 });
const liveItem = (over: Record<string, unknown> = {}) => ({ id: "ci1", category: "fluid", title: "Su", times_per_day: 6, target_ml: 1500, note: null, is_active: true, archived_at: null, ...over });
const livePlan = (canEdit = true) => ({ org_patient_id: "p-1", can_edit: canEdit, items: [liveItem(), liveItem({ id: "ci2", category: "hygiene", title: "Banyo", times_per_day: 1, target_ml: null })] });
const draft = { plan_id: "pl-3", version: 3, items: [{ item_id: "ci1", category: "fluid", title: "Su", times_per_day: 8, target_ml: 1800, note: null }], review_due_on: null, creator_name: "Ece Tan", updated_at: "2026-12-27T08:00:00Z" };
const versionRow = (over: Record<string, unknown> = {}) => ({ plan_id: "pl-2", version: 2, status: "approved", approved_at: "2026-12-01T09:00:00Z", approver_name: "Deniz Aydın", creator_name: "Ece Tan", item_count: 2, review_due_on: "2027-03-01", ...over });
const versions = (over: Record<string, unknown> = {}) => ({ approval_enabled: true, can_approve: true, draft: null, versions: [versionRow(), versionRow({ plan_id: "pl-1", version: 1, status: "superseded", review_due_on: null })], ...over });

const openPlan = async (role: "owner" | "manager" | "coordinator" = "manager") => {
  fake.state.rpcs.org_facility_care_day = () => careDay([ayten]);
  await renderConsole(FACILITY_PATHS.care, role);
  fireEvent.click(await screen.findByRole("button", { name: "Ayrıntı" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Bakım: Ayten Demir" }));
  fireEvent.click(dialog.getByRole("button", { name: "Bakım planı" }));
  return dialog;
};

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
});
afterEach(cleanup);

describe("care gap rules", () => {
  const cell = (over: Record<string, number>) => ({ planned: 3, done: 0, partial: 0, refused: 0, notDone: 0, totalMl: null, targetMl: null, ...over });
  it("counts what nobody marked: a refusal is a record, not a gap", () => {
    expect(careGap(cell({ done: 1 }))).toBe(2);
    expect(careGap(cell({ done: 1, partial: 1, refused: 1 }))).toBe(0);
    expect(careGap(cell({ notDone: 3 }))).toBe(0);
    expect(careGap(cell({ planned: 1, done: 4 }))).toBe(0);
  });
  it("keeps only the residents with a gap", () => {
    const of = (id: string, nutrition: ReturnType<typeof cell>) => ({ orgPatientId: id, displayName: id, status: "admitted" as const, unitId: "u", unitName: null, roomName: null, bedLabel: null, logs: [], categories: { nutrition, hygiene: cell({ planned: 0 }), mobilization: cell({ planned: 0 }), fluid: cell({ planned: 0 }) } });
    const rows = [of("a", cell({ done: 1 })), of("b", cell({ done: 2, refused: 1 }))];
    expect(residentGap(rows[0])).toBe(2);
    expect(withGaps(rows).map((row) => row.orgPatientId)).toEqual(["a"]);
  });
  it("reads the address of a care gap alert and ignores a day out of reach", () => {
    expect(careAddress(new URLSearchParams("unit=un-1&day=2026-12-25&gaps=1"), "2026-12-27", 31)).toEqual({ unitId: "un-1", day: "2026-12-25", isGapsOnly: true });
    expect(careAddress(new URLSearchParams("day=2026-11-01"), "2026-12-27", 31)).toEqual({ unitId: null, day: null, isGapsOnly: false });
    expect(careAddress(new URLSearchParams("day=2026-12-28&gaps=yes"), "2026-12-27", 31)).toEqual({ unitId: null, day: null, isGapsOnly: false });
    expect(careAddress(new URLSearchParams("day=bugun"), "2026-12-27", 31).day).toBeNull();
  });
});

describe("plan version rules", () => {
  it("sends only the keys the server knows", () => {
    expect(planItemPayload({ itemId: "ci1", category: "fluid", title: "Su", timesPerDay: 6, targetMl: 1500, note: null })).toEqual({ item_id: "ci1", category: "fluid", title: "Su", times_per_day: 6, target_ml: 1500 });
    expect(planItemPayload({ itemId: null, category: "hygiene", title: "Banyo", timesPerDay: 1, targetMl: 900, note: "Sabah" })).toEqual({ category: "hygiene", title: "Banyo", times_per_day: 1, note: "Sabah" });
  });
  it("validates the rows with the rules of a single item and keeps the item ids", () => {
    const bad = planRowsInput([{ ...emptyRow("a"), title: "Su", category: "fluid", timesPerDay: "13" }, emptyRow("b")]);
    expect(bad.items).toBeNull();
    expect(bad.problems).toEqual({ a: ["timesPerDay"], b: ["category", "title"] });
    const good = planRowsInput([{ key: "a", itemId: "ci1", category: "fluid", title: " Su ", timesPerDay: "6", targetMl: "1500", note: "" }]);
    expect(good.items).toEqual([{ itemId: "ci1", category: "fluid", title: "Su", timesPerDay: 6, targetMl: 1500, note: null }]);
    expect(planRowsInput(Array.from({ length: 21 }, (_, index) => ({ ...emptyRow(`k${index}`), category: "hygiene", title: "x" }))).items).toBeNull();
  });
  it("accepts a review day from today to 730 days ahead, or none", () => {
    expect(isReviewDayOk("", "2026-12-27")).toBe(true);
    expect(isReviewDayOk("2026-12-27", "2026-12-27")).toBe(true);
    expect(isReviewDayOk("2026-12-26", "2026-12-27")).toBe(false);
    expect(isReviewDayOk("2028-12-26", "2026-12-27")).toBe(true);
    expect(isReviewDayOk("2028-12-27", "2026-12-27")).toBe(false);
  });
  it("counts the live items a draft leaves out", () => {
    const live = [{ id: "ci1", isActive: true }, { id: "ci2", isActive: true }, { id: "ci3", isActive: false }].map((item) => ({ ...item, category: "hygiene" as const, title: "x", timesPerDay: 1, targetMl: null, note: null, archivedAt: null }));
    expect(archivedOnApproval(live, [{ itemId: "ci1", category: "hygiene", title: "x", timesPerDay: 1, targetMl: null, note: null }])).toBe(1);
  });
  it("fails the answer when the draft cannot be read", () => {
    expect(parsePlanVersions(versions({ draft: { plan_id: "pl-3" } }))).toBeNull();
    expect(parsePlanVersions({ versions: [] })).toBeNull();
    expect(parsePlanVersions(versions())?.versions).toHaveLength(2);
  });
});

describe("/console/care gaps", () => {
  it("marks the unmarked count in the cell and filters to the residents with a gap", async () => {
    fake.state.rpcs.org_facility_care_day = () => careDay([ayten, refusing]);
    await renderConsole(FACILITY_PATHS.care, "coordinator");
    const row = within((await screen.findByRole("rowheader", { name: /Ayten Demir/ })).closest("tr") as HTMLElement);
    expect(row.getByText("2 işaretlenmedi")).toBeTruthy();
    const other = within(screen.getByRole("rowheader", { name: /Hasan Kara/ }).closest("tr") as HTMLElement);
    expect(other.queryByText(/işaretlenmedi/)).toBeNull();
    const chip = screen.getByRole("button", { name: "Yalnız eksikler" });
    expect(chip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(chip);
    expect(screen.queryByRole("rowheader", { name: /Hasan Kara/ })).toBeNull();
    expect(screen.getByRole("rowheader", { name: /Ayten Demir/ })).toBeTruthy();
    expect(fake.callsOf("org_facility_care_day")).toHaveLength(1);
  });

  it("says so when nobody has a gap", async () => {
    fake.state.rpcs.org_facility_care_day = () => careDay([refusing]);
    await renderConsole(FACILITY_PATHS.care);
    fireEvent.click(await screen.findByRole("button", { name: "Yalnız eksikler" }));
    expect(screen.getByText("Bu gün için eksik işaret yok.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("opens with the unit, the day and the filter of a care gap alert", async () => {
    const day = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
    fake.state.rpcs.org_facility_care_day = () => careDay([ayten, refusing]);
    await renderConsole(`${FACILITY_PATHS.care}?unit=un-1&day=${day}&gaps=1`);
    await screen.findByRole("rowheader", { name: /Ayten Demir/ });
    expect(last("org_facility_care_day")).toEqual({ p_facility_id: "f1", p_unit_id: "un-1", p_day: day });
    expect(screen.getByRole("button", { name: "Yalnız eksikler" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("rowheader", { name: /Hasan Kara/ })).toBeNull();
  });

  it("ignores a day out of reach in the address", async () => {
    fake.state.rpcs.org_facility_care_day = () => careDay([ayten]);
    await renderConsole(`${FACILITY_PATHS.care}?day=2020-01-01`);
    await screen.findByRole("rowheader", { name: /Ayten Demir/ });
    expect(last("org_facility_care_day")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_day: null });
  });
});

describe("care plan without approval", () => {
  const expectG2 = async (dialog: Awaited<ReturnType<typeof openPlan>>) => {
    expect(await dialog.findByText("Su")).toBeTruthy();
    expect(dialog.getByRole("button", { name: "Kalem ekle" })).toBeTruthy();
    expect(dialog.getAllByRole("button", { name: "Arşivle" })).toHaveLength(2);
    expect(dialog.queryByText(/Sürüm/)).toBeNull();
    expect(dialog.queryByText("Önceki sürümler")).toBeNull();
    expect(dialog.queryByRole("button", { name: /Tasla/ })).toBeNull();
    expect(dialog.queryByRole("table")).toBeNull();
  };
  it("stays the direct editor when the versions are not opened on the server", async () => {
    fake.state.rpcs.org_care_plan = () => livePlan();
    delete fake.state.rpcs.org_care_plan_versions;
    await expectG2(await openPlan());
  });
  it("stays the direct editor when the switch is off", async () => {
    fake.state.rpcs.org_care_plan = () => livePlan();
    fake.state.rpcs.org_care_plan_versions = () => versions({ approval_enabled: false, versions: [] });
    await expectG2(await openPlan());
    expect(last("org_care_plan_versions")).toEqual({ p_org_patient_id: "p-1" });
  });
  it("stays the direct editor when the versions cannot be read", async () => {
    fake.state.rpcs.org_care_plan = () => livePlan();
    fake.state.rpcs.org_care_plan_versions = () => { throw new DbError("NOT_ALLOWED"); };
    await expectG2(await openPlan());
  });
});

describe("care plan with approval", () => {
  beforeEach(() => {
    fake.state.rpcs.org_care_plan = () => livePlan();
  });

  it("shows the version in force, the live items read only and the earlier versions", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions();
    const dialog = await openPlan();
    expect(await dialog.findByText("Yürürlükteki: Sürüm 2")).toBeTruthy();
    expect(dialog.getByText(/Deniz Aydın · .*Gözden geçirme/)).toBeTruthy();
    expect(dialog.getByText("Su")).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Kalem ekle" })).toBeNull();
    expect(dialog.queryByRole("button", { name: "Arşivle" })).toBeNull();
    expect(dialog.queryByRole("button", { name: "Düzenle" })).toBeNull();
    expect(dialog.getByRole("button", { name: "Taslak oluştur" })).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Onayla" })).toBeNull();
    const table = within(dialog.getByRole("table", { name: "Önceki sürümler" }));
    expect(table.getAllByRole("row")).toHaveLength(3);
    expect(table.getByText("Eski sürüm")).toBeTruthy();
  });

  it("says when no version is approved yet", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions({ versions: [] });
    const dialog = await openPlan();
    expect(await dialog.findByText("Onaylı sürüm yok")).toBeTruthy();
    expect(dialog.getByText("Henüz onaylanmış sürüm yok.")).toBeTruthy();
  });

  it("starts a draft from the live items and saves it with their ids", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions();
    fake.state.rpcs.org_care_plan_draft_save = () => ({ status: "saved", plan_id: "pl-3", version: 3, is_new: true });
    const dialog = await openPlan("coordinator");
    fireEvent.click(await dialog.findByRole("button", { name: "Taslak oluştur" }));
    const editor = within(await screen.findByRole("dialog", { name: "Bakım planı taslağı" }));
    expect(editor.getByText("2 / 20 kalem")).toBeTruthy();
    fireEvent.click(editor.getByRole("button", { name: "Kalem 2 çıkar" }));
    fireEvent.change(editor.getByLabelText("Günde kaç kez"), { target: { value: "8" } });
    fireEvent.click(editor.getByRole("button", { name: "Kalem ekle" }));
    fireEvent.click(editor.getByRole("button", { name: "Taslağı kaydet" }));
    expect(editor.getAllByText("Bu alan gerekli.").length).toBeGreaterThan(0);
    expect(fake.callsOf("org_care_plan_draft_save")).toHaveLength(0);
    fireEvent.change(editor.getByLabelText("Kategori"), { target: { value: "nutrition" } });
    fireEvent.change(editor.getAllByLabelText("Başlık")[1], { target: { value: "Ara öğün" } });
    fireEvent.click(editor.getByRole("button", { name: "Taslağı kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_care_plan_draft_save")).toHaveLength(1));
    expect(last("org_care_plan_draft_save")).toEqual({
      p_org_patient_id: "p-1", p_review_due_on: null,
      p_items: [{ item_id: "ci1", category: "fluid", title: "Su", times_per_day: 8, target_ml: 1500 }, { category: "nutrition", title: "Ara öğün", times_per_day: 1 }],
    });
    await waitFor(() => expect(fake.callsOf("org_care_plan_versions").length).toBeGreaterThan(1));
    expect(fake.callsOf("org_care_plan").length).toBeGreaterThan(1);
    expect(fake.callsOf("org_facility_care_day").length).toBeGreaterThan(1);
  });

  it("shows the server's refusal in the editor", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions();
    fake.state.rpcs.org_care_plan_draft_save = () => { throw new DbError("NOT_ALLOWED"); };
    const dialog = await openPlan();
    fireEvent.click(await dialog.findByRole("button", { name: "Taslak oluştur" }));
    const editor = within(await screen.findByRole("dialog", { name: "Bakım planı taslağı" }));
    fireEvent.click(editor.getByRole("button", { name: "Taslağı kaydet" }));
    expect(await editor.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Bakım planı taslağı" })).toBeTruthy();
  });

  it("discards a draft only after a confirmation", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions({ draft });
    fake.state.rpcs.org_care_plan_draft_discard = () => ({ status: "discarded" });
    const dialog = await openPlan();
    expect(await dialog.findByText("Sürüm 3 taslağı onay bekliyor")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Taslağı düzenle" }));
    const editor = within(await screen.findByRole("dialog", { name: "Bakım planı taslağını düzenle" }));
    expect((editor.getByLabelText("Günde kaç kez") as HTMLInputElement).value).toBe("8");
    fireEvent.click(editor.getByRole("button", { name: "Taslaktan vazgeç" }));
    expect(fake.callsOf("org_care_plan_draft_discard")).toHaveLength(0);
    fireEvent.click(editor.getByRole("button", { name: "Evet, vazgeç" }));
    await waitFor(() => expect(last("org_care_plan_draft_discard")).toEqual({ p_plan_id: "pl-3" }));
  });

  it("lets who may approve put the draft in force, naming what is archived", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions({ draft });
    fake.state.rpcs.org_care_plan_approve = () => ({ status: "approved", version: 3 });
    const dialog = await openPlan("manager");
    fireEvent.click(await dialog.findByRole("button", { name: "Onayla" }));
    const approve = within(await screen.findByRole("dialog", { name: "Sürüm 3 onaylansın mı?" }));
    expect(approve.getByText(/Taslakta 1 kalem var\. Taslakta olmayan 1 yürürlükteki kalem arşivlenir\./)).toBeTruthy();
    fireEvent.click(approve.getByRole("button", { name: "Onayla ve yürürlüğe al" }));
    await waitFor(() => expect(last("org_care_plan_approve")).toEqual({ p_plan_id: "pl-3" }));
    await waitFor(() => expect(fake.callsOf("org_care_plan_versions").length).toBeGreaterThan(1));
  });

  it("gives a coordinator no approve button", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions({ draft, can_approve: false });
    const dialog = await openPlan("coordinator");
    expect(await dialog.findByRole("button", { name: "Taslağı düzenle" })).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Onayla" })).toBeNull();
  });

  it("opens an earlier version read only", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions();
    fake.state.rpcs.org_care_plan_version = () => ({ plan_id: "pl-1", org_patient_id: "p-1", version: 1, status: "superseded", items: [{ item_id: "ci9", category: "mobilization", title: "Yürüyüş", times_per_day: 2, target_ml: null, note: "Koridorda" }], approved_at: "2026-10-01T09:00:00Z", approver_name: "Deniz Aydın", creator_name: "Ece Tan", review_due_on: null });
    const dialog = await openPlan();
    const table = within(await dialog.findByRole("table", { name: "Önceki sürümler" }));
    fireEvent.click(table.getAllByRole("button", { name: "Görüntüle" })[1]);
    const view = within(await screen.findByRole("dialog", { name: "Bakım planı: Sürüm 1" }));
    expect(last("org_care_plan_version")).toEqual({ p_plan_id: "pl-1" });
    expect(view.getByText("Yürüyüş")).toBeTruthy();
    expect(view.getByText(/Onaylayan: Deniz Aydın/)).toBeTruthy();
    expect(view.getAllByRole("button").map((button) => button.textContent)).toEqual(expect.not.arrayContaining(["Kaydet", "Onayla", "Arşivle"]));
    expect(view.queryByRole("textbox")).toBeNull();
  });

  it("shows the error of a version that cannot be read", async () => {
    fake.state.rpcs.org_care_plan_versions = () => versions();
    fake.state.rpcs.org_care_plan_version = () => { throw new DbError("NOT_FOUND"); };
    const dialog = await openPlan();
    fireEvent.click((await dialog.findAllByRole("button", { name: "Görüntüle" }))[0]);
    const view = within(await screen.findByRole("dialog", { name: "Bakım planı sürümü" }));
    expect(await view.findByText(/Bu kayıt artık yok/)).toBeTruthy();
  });
});
