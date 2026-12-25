import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { applyTeamPart, parseTeamPart, previewTeam } = await import("../services/bulkAssign");
const { runOffsetParts, sumRuns } = await import("../lib/bulkChunks");
const { toOrgError } = await import("../services/errors");
const SQL = Object.values(import.meta.glob<string>(["../../../../premuri/supabase/migrations/20270120000010_*.sql"], { query: "?raw", import: "default", eager: true })).join("\n");

const PART_PAIRS = 50;
/** The server's parts of a team of `total` pairs: 50 at a time, every pair newly assigned. */
const partsOf = (total: number) => ({ p_offset }: Record<string, unknown>) => {
  const offset = Number(p_offset);
  const next = Math.min(offset + PART_PAIRS, total);
  return { dry_run: false, assigned: next - offset, already: 0, skipped: [], has_more: next < total, next_offset: next < total ? next : null };
};
const preview = (total: number) => ({ dry_run: true, assigned: total, already: 0, to_assign: [], skipped: [] });
const offsets = () => fake.callsOf("org_apply_team_part").map((args) => (args as { p_offset: number }).p_offset);
const realRuns = () => fake.callsOf("org_apply_team").filter((args) => (args as { p_dry_run: boolean }).p_dry_run !== true);

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("selin", "caregiver")];
  fake.state.rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }]);
  fake.state.tables.org_patients = [patientRow("1", "Ayten Demir")];
  fake.state.tables.org_teams = [{ id: "t1", org_id: "o1", name: "Kadıköy", archived_at: null, org_team_members: [{ org_member_id: "m-selin" }], org_team_patients: [{ org_patient_id: "p-1" }] }];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

const openDialog = async (total: number) => {
  fake.state.rpcs.org_apply_team = () => preview(total);
  await renderConsole("/console/teams?team=t1");
  click(await screen.findByRole("button", { name: "Ekibi uygula" }).then(() => "Ekibi uygula"));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.click(await dialog.findByRole("button", { name: `${total} atamayı yap` }));
  return dialog;
};

describe("team apply services", () => {
  it("calls the functions with the names and parameters of the migration, the preview as a dry run only", async () => {
    fake.state.rpcs.org_apply_team = () => preview(3);
    fake.state.rpcs.org_apply_team_part = partsOf(3);
    await previewTeam("t1");
    await applyTeamPart("t1", 0);
    expect(fake.callsOf("org_apply_team")).toEqual([{ p_team_id: "t1", p_dry_run: true }]);
    expect(fake.callsOf("org_apply_team_part")).toEqual([{ p_team_id: "t1", p_offset: 0 }]);
    if (SQL !== "") expect(/function public\.org_apply_team_part\s*\(([^)]*)\)/.exec(SQL)?.[1]).toMatch(/p_team_id[\s\S]*p_offset/);
  });

  it("reads a part strictly: a real run, has_more and next_offset that agree, no unknown field", () => {
    const last = { dry_run: false, assigned: 2, already: 1, skipped: [], has_more: false, next_offset: null };
    expect(parseTeamPart(last)).toEqual({ run: { isDryRun: false, assigned: 2, already: 1, toAssign: [], skipped: [] }, nextOffset: null });
    expect(parseTeamPart({ ...last, shifts_cancelled: 0, has_more: true, next_offset: 50 })?.nextOffset).toBe(50);
    expect(parseTeamPart({ ...last, dry_run: true })).toBeNull();
    expect(parseTeamPart({ ...last, has_more: true })).toBeNull();
    expect(parseTeamPart({ ...last, next_offset: 50 })).toBeNull();
    expect(parseTeamPart({ ...last, has_more: true, next_offset: 0 })).toBeNull();
    expect(parseTeamPart({ ...last, to_assign: [] })).toBeNull();
    expect(parseTeamPart({ ...last, skipped: [{ member_id: "m" }] })).toBeNull();
  });

  it("refuses an answer that does not move forward", async () => {
    fake.state.rpcs.org_apply_team_part = () => ({ dry_run: false, assigned: 1, already: 0, skipped: [], has_more: true, next_offset: 50 });
    const stuck = await applyTeamPart("t1", 50);
    expect(!stuck.ok && stuck.error.code).toBe("UNKNOWN");
  });

  it.each([[1, [0]], [51, [0, 50]], [120, [0, 50, 100]]])("sends a team of %i pairs as parts from the offsets the server gave", async (total, expected) => {
    fake.state.rpcs.org_apply_team_part = partsOf(total);
    const seen: (number | null)[] = [];
    const outcome = await runOffsetParts(0, (offset) => applyTeamPart("t1", offset), (next) => seen.push(next));
    expect(offsets()).toEqual(expected);
    expect(seen).toEqual([...expected.slice(1), null]);
    expect(outcome).toMatchObject({ resumeAt: null, error: null });
    expect(sumRuns(outcome.runs)).toMatchObject({ assigned: total, already: 0, skipped: [] });
  });

  it("knows the refusal of a real run above 50 pairs", () => {
    expect(toOrgError(new DbError("BULK_TOO_MANY_PAIRS"))).toMatchObject({ code: "BULK_TOO_MANY_PAIRS", messageKey: "errors.org.BULK_TOO_MANY_PAIRS" });
  });
});

describe("team apply dialog", () => {
  it("applies a team of 51 pairs in two parts and sums them", async () => {
    fake.state.rpcs.org_apply_team_part = partsOf(51);
    const dialog = await openDialog(51);
    expect(await dialog.findByText(/^51 çiftin/)).toBeTruthy();
    expect(offsets()).toEqual([0, 50]);
    expect(realRuns()).toEqual([]);
    expect(dialog.queryByText(/İşlem yarıda kaldı/)).toBeNull();
  });

  it("stops at a part that fails, shows what was done and goes on from that part, never from the start", async () => {
    let isDown = true;
    fake.state.rpcs.org_apply_team_part = (args) => {
      if (isDown && Number(args.p_offset) === 50) throw new Error("network");
      return partsOf(120)(args);
    };
    const dialog = await openDialog(120);
    expect(await dialog.findByText(/İşlem yarıda kaldı: 120 çiftin 50 tanesi işlendi, 70 çift yanıtsız kaldı/)).toBeTruthy();
    expect(offsets()).toEqual([0, 50]);
    isDown = false;
    fireEvent.click(dialog.getByRole("button", { name: "Kalan 70 çiftle devam et" }));
    await waitFor(() => expect(dialog.queryByText(/İşlem yarıda kaldı/)).toBeNull());
    expect(offsets()).toEqual([0, 50, 50, 100]);
    expect(await dialog.findByText(/^120 çiftin/)).toBeTruthy();
    expect(realRuns()).toEqual([]);
  });

  it("writes nothing and says why when the first part is refused", async () => {
    fake.state.rpcs.org_apply_team_part = () => {
      throw new DbError("BULK_TOO_MANY_PAIRS");
    };
    const dialog = await openDialog(60);
    expect(await dialog.findByText(/Tek istekte en çok 50 atama işlenebilir/)).toBeTruthy();
    expect(offsets()).toEqual([0]);
    expect(dialog.getByRole("button", { name: "60 atamayı yap" })).toBeTruthy();
    expect(realRuns()).toEqual([]);
  });
});
