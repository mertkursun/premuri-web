import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { linkRow, memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { previewTeam, bulkAssign, bulkUnassign, fetchAssignCandidates, parseBulkAssign, parseBulkUnassign, parseCandidates } = await import("../services/bulkAssign");
const { ORG_ERROR_CODES } = await import("../services/errors");
const { busyRequests, countsOf, mergeRetry, resultTone, selectionProblem, skipKind } = await import("../lib/bulkAssignModel");

const SQL = Object.values(
  import.meta.glob<string>(["../../../../premuri/supabase/migrations/20270120000001_*.sql", "../../../../premuri/supabase/migrations/20270120000002_*.sql", "../../../../premuri/supabase/migrations/20270120000003_*.sql"], { query: "?raw", import: "default", eager: true }),
).join("\n");

const candidate = (id: string, name: string, over: Record<string, unknown> = {}) => ({ org_patient_id: `p-${id}`, group_id: `g-${id}`, display_name: name, external_ref: `SE-${id}`, area_label: null, status: "active", has_consent: true, caregiver_count: 3, caregiver_limit: 12, team_ids: [], ...over });
const DRY = { dry_run: true, assigned: 1, already: 1, to_assign: [{ member_id: "m-selin", group_id: "g-1" }], skipped: [{ member_id: "m-selin", group_id: "g-2", code: "PLAN_LIMIT_CAREGIVERS", limit: 12, current: 12 }, { member_id: "m-burak", group_id: "g-2", code: "SOMETHING_NEW" }] };
const REAL = { dry_run: false, assigned: 1, already: 1, skipped: DRY.skipped };
const option = (name: RegExp) => screen.getByRole("option", { name });
const pick = async (...names: RegExp[]) => {
  await screen.findByRole("option", { name: names[0] ?? /./ });
  names.forEach((name) => fireEvent.click(option(name)));
};

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("eski", "caregiver", { status: "offboarded" })];
  fake.state.rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }, { member_id: "m-burak", full_name: "Burak Tuna", email: "burak@kurum.com.tr" }]);
  fake.state.tables.care_group_members = [linkRow("1", "burak")];
  fake.state.tables.org_patients = [patientRow("1", "Ayten Demir"), patientRow("2", "Fatma Koç"), patientRow("3", "Zehra Kılıç", { status: "pending_consent" })];
  fake.state.rpcs.console_assign_candidates = () => ({ is_truncated: false, candidates: [candidate("1", "Ayten Demir", { area_label: "2. kat" }), candidate("2", "Fatma Koç", { caregiver_count: 12 }), candidate("3", "Zehra Kılıç", { status: "pending_consent", has_consent: false, caregiver_count: null })] });
  fake.state.rpcs.org_bulk_assign = ({ p_dry_run }) => (p_dry_run ? DRY : REAL);
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("bulk assignment services", () => {
  it("calls the functions with the names and parameters of the migration", async () => {
    fake.state.rpcs.org_bulk_unassign = () => ({ dry_run: true, removed: 2, not_assigned: 0, shifts_cancelled: 7, skipped: [] });
    fake.state.rpcs.org_apply_team = () => DRY;
    await bulkAssign("o1", ["m-selin"], ["g-1"], true);
    await bulkUnassign("o1", ["m-selin"], ["g-1"], true);
    await previewTeam("t1");
    await fetchAssignCandidates("o1");
    expect(fake.callsOf("org_bulk_assign")).toEqual([{ p_org_id: "o1", p_member_ids: ["m-selin"], p_group_ids: ["g-1"], p_group_role: "caregiver", p_dry_run: true }]);
    expect(fake.callsOf("org_bulk_unassign")).toEqual([{ p_org_id: "o1", p_member_ids: ["m-selin"], p_group_ids: ["g-1"], p_dry_run: true }]);
    expect(fake.callsOf("org_apply_team")).toEqual([{ p_team_id: "t1", p_dry_run: true }]);
    expect(fake.callsOf("console_assign_candidates")).toEqual([{ p_org_id: "o1" }]);
    for (const call of fake.state.calls.filter((entry) => entry.name !== "org_staff_directory")) {
      const body = new RegExp(`function public\\.${call.name}\\s*\\(([^)]*)\\)`).exec(SQL)?.[1];
      if (SQL === "") continue;
      expect(body, call.name).toBeDefined();
      for (const param of Object.keys(call.args as object)) expect(body, `${call.name}.${param}`).toContain(param);
    }
  });

  it.skipIf(SQL === "")("has a text for every code the three migrations raise", () => {
    const raised = [...new Set([...SQL.matchAll(/message = '([A-Z_]+)'/g)].map((match) => match[1] ?? ""))];
    expect(raised).toContain("TEAM_TOO_LARGE");
    expect(raised.filter((code) => !(ORG_ERROR_CODES as readonly string[]).includes(code))).toEqual([]);
  });

  it("turns the snake_case answer into camelCase and keeps a code it does not know", () => {
    expect(parseBulkAssign(DRY)).toEqual({
      isDryRun: true, assigned: 1, already: 1, toAssign: [{ memberId: "m-selin", groupId: "g-1" }],
      skipped: [{ memberId: "m-selin", groupId: "g-2", code: "PLAN_LIMIT_CAREGIVERS", limit: 12, current: 12 }, { memberId: "m-burak", groupId: "g-2", code: "SOMETHING_NEW", limit: null, current: null }],
    });
    expect(parseBulkAssign(REAL)?.toAssign).toEqual([]);
    expect(parseBulkUnassign({ dry_run: false, removed: 2, not_assigned: 1, shifts_cancelled: 7, skipped: [] })).toEqual({ isDryRun: false, removed: 2, notAssigned: 1, shiftsCancelled: 7, skipped: [] });
    expect(parseCandidates({ is_truncated: true, candidates: [candidate("3", "Zehra Kılıç", { has_consent: false, caregiver_count: null, team_ids: ["t1"] })] })).toEqual({
      isTruncated: true,
      candidates: [{ orgPatientId: "p-3", groupId: "g-3", displayName: "Zehra Kılıç", externalRef: "SE-3", areaLabel: null, status: "active", hasConsent: false, caregiverCount: null, caregiverLimit: 12, teamIds: ["t1"] }],
    });
  });

  it("reads a candidate without a seat count (contract ended) and an empty list as answers, not failures", () => {
    expect(parseCandidates({ is_truncated: false, candidates: [candidate("1", "Ayten Demir", { caregiver_count: null })] })?.candidates[0]).toMatchObject({ hasConsent: true, caregiverCount: null, caregiverLimit: 12 });
    expect(parseCandidates({ is_truncated: false, candidates: [] })).toEqual({ candidates: [], isTruncated: false });
  });

  it("refuses an answer it does not fully understand", async () => {
    expect(parseBulkAssign({ ...DRY, surprise: 1 })).toBeNull();
    expect(parseBulkAssign({ ...DRY, assigned: "1" })).toBeNull();
    expect(parseBulkAssign({ ...DRY, skipped: [{ member_id: "m-selin", code: "X" }] })).toBeNull();
    expect(parseBulkAssign({ ...DRY, to_assign: undefined })).toBeNull();
    expect(parseBulkUnassign({ dry_run: true, removed: 1, not_assigned: 0, skipped: [] })).toBeNull();
    expect(parseCandidates({ candidates: [] })).toBeNull();
    expect(parseCandidates({ is_truncated: false, candidates: [{ ...candidate("1", "A"), geo_lat: 41 }] })).toBeNull();
    /* A real run answered where a dry run was asked for is not a preview. */
    fake.state.rpcs.org_bulk_assign = () => REAL;
    expect((await bulkAssign("o1", ["m-selin"], ["g-1"], true)).ok).toBe(false);
  });

  it("counts, tones and retries by the server's numbers only", () => {
    expect([selectionProblem(0, 3), selectionProblem(2, 0), selectionProblem(20, 25), selectionProblem(21, 25)]).toEqual(["empty", "empty", null, "tooMany"]);
    expect([skipKind("ORG_BUSY"), skipKind("INTERNAL"), skipKind("NOT_FOUND")]).toEqual(["ORG_BUSY", "OTHER", "OTHER"]);
    const first = parseBulkAssign({ dry_run: false, assigned: 1, already: 0, skipped: [{ member_id: "a", group_id: "g1", code: "ORG_BUSY" }, { member_id: "b", group_id: "g1", code: "ORG_BUSY" }, { member_id: "a", group_id: "g2", code: "ORG_BUSY" }, { member_id: "a", group_id: "g3", code: "ORG_CONSENT_REQUIRED" }] });
    if (!first) throw new Error("fixture");
    expect(countsOf(first)).toEqual({ total: 5, done: 1, unchanged: 0, skipped: 4, shifts: 0 });
    expect(busyRequests(first.skipped)).toEqual([{ groupId: "g1", memberIds: ["a", "b"] }, { groupId: "g2", memberIds: ["a"] }]);
    const merged = mergeRetry(first, [{ ...first, assigned: 2, already: 0, skipped: [] }, { ...first, assigned: 0, already: 0, skipped: [{ memberId: "a", groupId: "g2", code: "ORG_BUSY", limit: null, current: null }] }]);
    expect(countsOf(merged)).toEqual({ total: 5, done: 3, unchanged: 0, skipped: 2, shifts: 0 });
    expect([resultTone(countsOf(merged)), resultTone({ total: 2, done: 0, unchanged: 0, skipped: 2, shifts: 0 }), resultTone({ total: 2, done: 1, unchanged: 1, skipped: 0, shifts: 0 })]).toEqual(["partial", "none", "all"]);
  });
});

describe("bulk assignment page", () => {
  it("is closed to coordinators and asks the server nothing", async () => {
    await renderConsole("/console/staff/assign", "coordinator");
    expect(await screen.findByText("Bu sayfaya erişiminiz yok")).toBeTruthy();
    expect(fake.callsOf("console_assign_candidates")).toEqual([]);
  });

  it.each(["owner", "manager"] as const)("goes from selection over the server's preview to a partial result (%s)", async (role) => {
    await renderConsole("/console/staff/assign", role);
    await pick(/Selin Akın/, /Burak Tuna/);
    await pick(/Ayten Demir/, /Fatma Koç/);
    expect(screen.queryByRole("option", { name: /Adı görünmeyen/ })).toBeNull();
    expect(option(/Ayten Demir/).textContent).toContain("2. kat · 3 / 12 personel");
    expect(screen.getByText("Grup rolü: Bakıcı")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: /Grup rolü/ })).toBeNull();
    expect(await screen.findByText("2 personel × 2 hasta = 4 çift · en çok 500")).toBeTruthy();
    expect(fake.callsOf("org_bulk_assign")).toEqual([]);

    click("Önizle");
    const confirm = await screen.findByRole("button", { name: "1 atamayı yap" });
    expect(document.activeElement?.textContent).toBe("Atama önizlemesi");
    expect(fake.callsOf("org_bulk_assign")).toEqual([{ p_org_id: "o1", p_member_ids: ["m-selin", "m-burak"], p_group_ids: ["g-1", "g-2"], p_group_role: "caregiver", p_dry_run: true }]);
    expect(screen.getByText("Atanacak").nextElementSibling?.textContent).toBe("1");
    expect(screen.getByText("Zaten atanmış").nextElementSibling?.textContent).toBe("1");
    expect(screen.getByText("Atlanacak").nextElementSibling?.textContent).toBe("2");
    expect(within(screen.getByRole("row", { name: /Selin Akın/ })).getByText("Bu hastada 12 / 12 personel var. Önce bir kişiyi çıkarın.")).toBeTruthy();

    fireEvent.click(confirm);
    const summary = await screen.findByText("4 çiftten 2 çift işlendi, 2 çift atlandı. Atlanan çiftlerde hiçbir şey değişmedi.");
    expect(summary.closest("[role=status]")?.className).toContain("pc-notice--warning");
    expect(document.activeElement).toBe(summary);
    expect(fake.callsOf("org_bulk_assign").map((args) => (args as { p_dry_run: boolean }).p_dry_run)).toEqual([true, false]);
    const unknown = screen.getByRole("row", { name: /Burak Tuna/ });
    expect(within(unknown).getByText("Atanamadı")).toBeTruthy();
    expect(within(unknown).getByText("Bu çift atanamadı. Yeniden deneyin; sürerse destekle paylaşın.")).toBeTruthy();
    expect(screen.getByText("Bu sonuç sayfadan ayrılınca kaybolur. İhtiyacınız varsa dosyayı indirin.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Meşgul olan/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Personele dön" }).getAttribute("href")).toBe("/console/staff");
    click("Yeni toplu atama");
    expect(await screen.findByText("0 personel × 0 hasta = 0 çift · en çok 500")).toBeTruthy();
  });

  it("closes a patient without consent for assigning, says why, and opens it for removing", async () => {
    fake.state.rpcs.org_bulk_unassign = ({ p_dry_run }) => ({ dry_run: p_dry_run, removed: 1, not_assigned: 0, shifts_cancelled: 7, skipped: [] });
    await renderConsole("/console/staff/assign");
    await pick(/Selin Akın/);
    await pick(/Zehra Kılıç/);
    const closed = option(/Zehra Kılıç/);
    expect(closed.getAttribute("aria-disabled")).toBe("true");
    expect(closed.getAttribute("aria-selected")).toBe("false");
    expect(document.getElementById(closed.getAttribute("aria-describedby") ?? "")?.textContent).toBe("Rıza yok · atanamaz");
    expect(closed.textContent).toContain("— / 12 personel");
    click("Önizle");
    expect((await screen.findByRole("alert")).textContent).toBe("Önce en az bir personel ve bir hasta seçin.");
    expect(fake.callsOf("org_bulk_assign")).toEqual([]);

    click("Atamayı kaldır");
    expect(screen.queryByText("Grup rolü: Bakıcı")).toBeNull();
    fireEvent.click(option(/Zehra Kılıç/));
    click("Önizle");
    expect(await screen.findByText("1 atama kaldırılacak · 7 gelecek vardiya iptal edilecek. Kişiler bu hastaların verisine erişemez.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "1 atamayı kaldır" }));
    expect(await screen.findByText("1 çiftin tümü işlendi.")).toBeTruthy();
    expect(screen.getByText("İptal edilen vardiya").nextElementSibling?.textContent).toBe("7");
    expect(fake.callsOf("org_bulk_unassign")).toEqual([{ p_org_id: "o1", p_member_ids: ["m-selin"], p_group_ids: ["g-3"], p_dry_run: true }, { p_org_id: "o1", p_member_ids: ["m-selin"], p_group_ids: ["g-3"], p_dry_run: false }]);
  });

  it("keeps the preview button open above 500 pairs and explains instead of sending", async () => {
    fake.state.tables.org_members = Array.from({ length: 21 }, (_, i) => memberRow(`s${i}`, "caregiver"));
    fake.state.rpcs.console_assign_candidates = () => ({ is_truncated: false, candidates: Array.from({ length: 25 }, (_, i) => candidate(`${i}`, `Hasta ${i}`)) });
    await renderConsole("/console/staff/assign");
    fireEvent.click(await screen.findByLabelText("Listelenen 21 kişinin tümü"));
    fireEvent.click(await screen.findByLabelText("Listelenen 25 hastadan seçilebilen 25 hasta"));
    click("Önizle");
    expect((await screen.findByRole("alert")).textContent).toBe("En çok 500 çift seçebilirsiniz; şu an 525. Seçimi daraltın ya da iki işlemde yapın.");
    expect(fake.callsOf("org_bulk_assign")).toEqual([]);
  });

  it("draws no preview when the dry run fails", async () => {
    fake.state.rpcs.org_bulk_assign = () => {
      throw new DbError("down", "08006");
    };
    await renderConsole("/console/staff/assign");
    await pick(/Selin Akın/);
    await pick(/Ayten Demir/);
    click("Önizle");
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(screen.queryByText("Atanacak")).toBeNull();
    expect(screen.queryByRole("button", { name: /atamayı yap/ })).toBeNull();
  });

  it("sends the user back to a fresh preview when the answer of the real run is lost", async () => {
    fake.state.rpcs.org_bulk_assign = ({ p_dry_run }) => {
      if (!p_dry_run) throw new DbError("connection reset", "08006");
      return DRY;
    };
    await renderConsole("/console/staff/assign");
    await pick(/Selin Akın/);
    await pick(/Ayten Demir/);
    click("Önizle");
    fireEvent.click(await screen.findByRole("button", { name: "1 atamayı yap" }));
    expect(await screen.findByText("Sonuç alınamadı. Bazı atamalar yapılmış olabilir; yeniden önizleyin.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "1 atamayı yap" })).toBeNull();
    click("Yeniden önizle");
    expect(await screen.findByRole("button", { name: "1 atamayı yap" })).toBeTruthy();
    expect(fake.callsOf("org_bulk_assign").map((args) => (args as { p_dry_run: boolean }).p_dry_run)).toEqual([true, false, true]);
  });

  it("retries only the pairs that met a busy record", async () => {
    const busy = { member_id: "m-selin", group_id: "g-1", code: "ORG_BUSY" };
    let real = 0;
    fake.state.rpcs.org_bulk_assign = ({ p_dry_run }) => {
      if (p_dry_run) return { ...DRY, skipped: [] };
      real += 1;
      return real === 1 ? { dry_run: false, assigned: 1, already: 0, skipped: [busy] } : { dry_run: false, assigned: 1, already: 0, skipped: [] };
    };
    await renderConsole("/console/staff/assign");
    await pick(/Selin Akın/, /Burak Tuna/);
    await pick(/Ayten Demir/);
    click("Önizle");
    fireEvent.click(await screen.findByRole("button", { name: "1 atamayı yap" }));
    fireEvent.click(await screen.findByRole("button", { name: "Meşgul olan 1 çifti yeniden dene" }));
    expect(await screen.findByText("2 çiftin tümü atandı.")).toBeTruthy();
    expect(fake.callsOf("org_bulk_assign").at(-1)).toEqual({ p_org_id: "o1", p_member_ids: ["m-selin"], p_group_ids: ["g-1"], p_group_role: "caregiver", p_dry_run: false });
    await waitFor(() => expect(screen.queryByRole("table")).toBeNull());
  });

  it("moves through the list with the keyboard as one tab stop", async () => {
    await renderConsole("/console/staff/assign");
    await screen.findByRole("option", { name: /Selin Akın/ });
    const list = screen.getByRole("listbox", { name: "Personel" });
    expect(list.getAttribute("aria-multiselectable")).toBe("true");
    expect(list.tabIndex).toBe(0);
    fireEvent.focus(list);
    fireEvent.keyDown(list, { key: " " });
    fireEvent.keyDown(list, { key: "ArrowDown", shiftKey: true });
    expect(within(list).getAllByRole("option").map((item) => item.getAttribute("aria-selected"))).toEqual(["true", "true"]);
    expect(list.getAttribute("aria-activedescendant")).toBe(option(/Burak Tuna/).id);
  });
});
