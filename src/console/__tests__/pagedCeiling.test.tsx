/** QA finding B3: a paged read that stops at the ceiling says so, and the register shows it. */
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
const ceiling = vi.hoisted(() => ({ isReached: false }));
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
vi.mock("../services/patients", async (original) => {
  const real = await original<typeof import("../services/patients")>();
  return {
    ...real,
    fetchPatients: async (orgId: string) => {
      const result = await real.fetchPatients(orgId);
      return result.ok && ceiling.isReached ? { ...result, isTruncated: true } : result;
    },
  };
});
const { renderConsole } = await import("./renderConsole");
const { MAX_ROWS, orThrowPaged, runPaged } = await import("../services/call");

const PAGE = 1000;
const NOTICE = /en çok 20\.000 kayıt okur/;
/** A table of `total` rows, answered a page at a time. */
const table = (total: number) => {
  const request = vi.fn(async (from: number, to: number) => ({ data: Array.from({ length: Math.max(0, Math.min(to + 1, total) - from) }, (_, index) => ({ n: from + index })), error: null }));
  return { request, read: () => runPaged(request, (row) => row.n as number) };
};

describe("runPaged", () => {
  it("reads a table below the ceiling whole and flags nothing", async () => {
    const { request, read } = table(PAGE + 1);
    const result = await read();
    expect(result).toEqual({ ok: true, data: Array.from({ length: PAGE + 1 }, (_, index) => index) });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("flags a read that stopped at the ceiling", async () => {
    const { request, read } = table(MAX_ROWS + 1);
    const result = await read();
    expect(result.ok && result.data).toHaveLength(MAX_ROWS);
    expect(result.isTruncated).toBe(true);
    expect(request).toHaveBeenCalledTimes(MAX_ROWS / PAGE);
  });

  it("keeps the flag on the way to a screen", async () => {
    expect((await orThrowPaged(table(MAX_ROWS + 1).read())).isTruncated).toBe(true);
    expect(await orThrowPaged(table(2).read())).toEqual({ rows: [0, 1], isTruncated: false });
  });
});

describe("the register at the ceiling", () => {
  beforeEach(() => {
    fake = createFake();
    ceiling.isReached = false;
    fake.state.rpcs.console_group_overview_page = () => [];
    fake.state.tables.org_members = [memberRow("me", "owner")];
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
  });
  afterEach(cleanup);

  it("says that the list is not whole", async () => {
    ceiling.isReached = true;
    await renderConsole("/console?view=manage", "owner");
    await screen.findByText("Hatice Yıldırım");
    expect(screen.getByText(NOTICE)).toBeTruthy();
  });

  it("says the same on the consent list", async () => {
    ceiling.isReached = true;
    await renderConsole("/console?view=consent", "owner");
    expect(await screen.findByText(NOTICE)).toBeTruthy();
  });

  it("says nothing when everything was read", async () => {
    await renderConsole("/console?view=manage", "owner");
    await screen.findByText("Hatice Yıldırım");
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});
