import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { BULK_CHUNK_PAIRS, chunkRequests, pairsIn, pairsOf, runChunks, sumRuns } = await import("../lib/bulkChunks");
const { MAX_PAIRS } = await import("../lib/bulkAssignModel");

const ids = (prefix: string, count: number): string[] => Array.from({ length: count }, (_, index) => `${prefix}${String(index).padStart(3, "0")}`);
const pairKeys = (chunks: ReturnType<typeof chunkRequests>): string[] => chunks.flatMap((chunk) => chunk.memberIds.flatMap((member) => chunk.groupIds.map((group) => `${member}|${group}`)));
const assignRun = (assigned: number, already = 0, skipped: { memberId: string; groupId: string; code: string; limit: null; current: null }[] = []) => ({ isDryRun: false, assigned, already, toAssign: [], skipped });
const skip = (memberId: string, groupId: string, code: string) => ({ memberId, groupId, code, limit: null, current: null });

describe("bulk chunks", () => {
  it("keeps the part size in one named constant", () => {
    expect(BULK_CHUNK_PAIRS).toBe(50);
  });

  it.each([[1, 49, 1], [1, 50, 1], [1, 51, 2], [49, 1, 1], [50, 1, 1], [51, 1, 2], [10, 50, 10], [20, 25, 13], [25, 20, 10], [500, 1, 10], [1, 500, 10], [51, 9, 10], [7, 8, 2], [100, 5, 10]])(
    "splits %i people × %i groups into %i parts, each pair once, none above the limit",
    (members, groups, parts) => {
      const chunks = chunkRequests(ids("m", members), ids("g", groups));
      expect(chunks).toHaveLength(parts);
      expect(Math.max(...chunks.map(pairsOf))).toBeLessThanOrEqual(BULK_CHUNK_PAIRS);
      expect(pairsIn(chunks)).toBe(members * groups);
      const keys = pairKeys(chunks);
      expect(new Set(keys).size).toBe(members * groups);
    },
  );

  it("never exceeds the limit for any selection up to the largest one", () => {
    for (let members = 1; members <= MAX_PAIRS; members += 1) {
      const groups = Math.floor(MAX_PAIRS / members);
      const chunks = chunkRequests(ids("m", members), ids("g", groups));
      expect(chunks.every((chunk) => pairsOf(chunk) <= BULK_CHUNK_PAIRS && pairsOf(chunk) > 0), `${members}×${groups}`).toBe(true);
      expect(pairsIn(chunks), `${members}×${groups}`).toBe(members * groups);
    }
  });

  it("gives the same parts whatever the order of the selection, without repeats", () => {
    const straight = chunkRequests(["m-b", "m-a", "m-c"], ["g-2", "g-1"], 4);
    expect(chunkRequests(["m-c", "m-a", "m-b", "m-a"], ["g-1", "g-2", "g-1"], 4)).toEqual(straight);
    expect(straight).toEqual([{ memberIds: ["m-a", "m-b", "m-c"], groupIds: ["g-1"] }, { memberIds: ["m-a", "m-b", "m-c"], groupIds: ["g-2"] }]);
    expect(chunkRequests([], ["g-1"])).toEqual([]);
    expect(chunkRequests(["m-a"], [])).toEqual([]);
  });

  it("sums the answers of the parts and keeps every skipped pair with its code", () => {
    expect(sumRuns([])).toBeNull();
    expect(sumRuns([assignRun(3, 1, [skip("m1", "g1", "ORG_BUSY")]), assignRun(0, 2), assignRun(4, 0, [skip("m2", "g9", "SOMETHING_NEW")])])).toEqual(
      assignRun(7, 3, [skip("m1", "g1", "ORG_BUSY"), skip("m2", "g9", "SOMETHING_NEW")]),
    );
    expect(sumRuns([{ isDryRun: false, removed: 2, notAssigned: 1, shiftsCancelled: 7, skipped: [] }, { isDryRun: false, removed: 5, notAssigned: 0, shiftsCancelled: 3, skipped: [skip("m1", "g1", "ORG_BUSY")] }])).toEqual(
      { isDryRun: false, removed: 7, notAssigned: 1, shiftsCancelled: 10, skipped: [skip("m1", "g1", "ORG_BUSY")] },
    );
  });

  it("stops at the first part that fails and resumes with the rest only", async () => {
    const chunks = chunkRequests(ids("m", 10), ids("g", 20));
    expect(chunks).toHaveLength(4);
    const sent: string[] = [];
    let isDown = true;
    const send = async (chunk: (typeof chunks)[number]) => {
      const key = chunk.groupIds.join(",");
      if (isDown && chunk === chunks[2]) return { ok: false as const, error: "lost" };
      sent.push(key);
      return { ok: true as const, data: assignRun(pairsOf(chunk)) };
    };
    const progress: number[] = [];
    const first = await runChunks(chunks, send, (pairs) => progress.push(pairs));
    expect(first.error).toBe("lost");
    expect(first.runs).toHaveLength(2);
    expect(first.rest).toEqual(chunks.slice(2));
    expect(progress).toEqual([50, 100]);
    isDown = false;
    const second = await runChunks(first.rest, send);
    expect(second).toMatchObject({ rest: [], error: null });
    expect(sent).toEqual(chunks.map((chunk) => chunk.groupIds.join(",")));
    expect(sumRuns([...first.runs, ...second.runs])).toEqual(assignRun(200));
  });
});

describe("bulk assignment in parts", () => {
  const MEMBERS = 3;
  const PATIENTS = 40;
  const candidate = (index: number) => ({ org_patient_id: `p-${index}`, group_id: `g-${String(index).padStart(2, "0")}`, display_name: `Hasta ${index}`, external_ref: null, area_label: null, status: "active", has_consent: true, caregiver_count: 1, caregiver_limit: 12, team_ids: [] });
  const realCalls = () => fake.callsOf("org_bulk_assign").map((args) => args as { p_member_ids: string[]; p_group_ids: string[]; p_dry_run: boolean }).filter((args) => !args.p_dry_run);
  const answer = (args: Record<string, unknown>) => {
    const pairs = (args.p_member_ids as string[]).length * (args.p_group_ids as string[]).length;
    return args.p_dry_run ? { dry_run: true, assigned: pairs, already: 0, to_assign: [], skipped: [] } : { dry_run: false, assigned: pairs - 1, already: 1, skipped: [] };
  };
  const open = async () => {
    await renderConsole("/console/staff/assign");
    fireEvent.click(await screen.findByLabelText(`Listelenen ${MEMBERS} kişinin tümü`));
    fireEvent.click(await screen.findByLabelText(`Listelenen ${PATIENTS} hastadan seçilebilen ${PATIENTS} hasta`));
    click("Önizle");
    fireEvent.click(await screen.findByRole("button", { name: "120 atamayı yap" }));
  };

  beforeEach(() => {
    fake = createFake();
    fake.state.rpcs.console_group_overview_page = () => [];
    fake.state.tables.org_members = Array.from({ length: MEMBERS }, (_, index) => memberRow(`s${index}`, "caregiver"));
    fake.state.rpcs.org_staff_directory = () => [];
    fake.state.tables.care_group_members = [];
    fake.state.tables.org_patients = [];
    fake.state.rpcs.console_assign_candidates = () => ({ is_truncated: false, candidates: Array.from({ length: PATIENTS }, (_, index) => candidate(index)) });
    fake.state.rpcs.org_bulk_assign = answer;
  });
  afterEach(() => {
    cleanup();
    clearFlash();
  });

  it("previews once for the whole selection and writes in parts of at most 50 pairs whose sum is the result", async () => {
    await open();
    expect(await screen.findByText("120 çiftin tümü atandı.")).toBeTruthy();
    const calls = fake.callsOf("org_bulk_assign").map((args) => args as { p_member_ids: string[]; p_group_ids: string[]; p_dry_run: boolean });
    expect(calls.filter((args) => args.p_dry_run)).toHaveLength(1);
    expect(calls[0]?.p_group_ids).toHaveLength(PATIENTS);
    expect(realCalls().map((args) => args.p_member_ids.length * args.p_group_ids.length)).toEqual([48, 48, 24]);
    expect(realCalls().flatMap((args) => args.p_group_ids)).toEqual(Array.from({ length: PATIENTS }, (_, index) => `g-${String(index).padStart(2, "0")}`));
    expect(screen.getByText("Atandı").nextElementSibling?.textContent).toBe("117");
    expect(screen.getByText("Zaten atanmıştı").nextElementSibling?.textContent).toBe("3");
  });

  it("shows how far the run is while it goes", async () => {
    let release: (() => void) | null = null;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let real = 0;
    fake.state.rpcs.org_bulk_assign = (args) => {
      if (!args.p_dry_run) real += 1;
      return !args.p_dry_run && real === 2 ? gate.then(() => answer(args)) : answer(args);
    };
    await open();
    expect(await screen.findByText("48 / 120 çift işlendi")).toBeTruthy();
    (release as (() => void) | null)?.();
    expect(await screen.findByText("120 çiftin tümü atandı.")).toBeTruthy();
    expect(screen.queryByText(/çift işlendi$/)).toBeNull();
  });

  it("stops when a part gets no answer, shows what was done and sends only the rest again", async () => {
    let real = 0;
    let isDown = true;
    fake.state.rpcs.org_bulk_assign = (args) => {
      if (args.p_dry_run) return answer(args);
      real += 1;
      if (isDown && real === 2) throw new DbError("connection reset", "08006");
      return answer(args);
    };
    await open();
    expect(await screen.findByText(/İşlem yarıda kaldı: 120 çiftin 48 tanesi işlendi, 72 çift yanıtsız kaldı\./)).toBeTruthy();
    expect(screen.getByText("Atandı").nextElementSibling?.textContent).toBe("47");
    expect(realCalls()).toHaveLength(2);
    isDown = false;
    click("Kalan 72 çifti yeniden dene");
    expect(await screen.findByText("120 çiftin tümü atandı.")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/İşlem yarıda kaldı/)).toBeNull());
    const groups = realCalls().map((args) => args.p_group_ids.join(","));
    expect(groups).toHaveLength(4);
    expect(groups[2]).toBe(groups[1]);
    expect(groups.filter((key) => key === groups[0])).toHaveLength(1);
    expect(screen.getByText("Atandı").nextElementSibling?.textContent).toBe("117");
    expect(screen.getByText("Zaten atanmıştı").nextElementSibling?.textContent).toBe("3");
  });
});
