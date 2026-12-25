/** QA round (G51), gap plan G37: how the paged overview ends. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { fetchOverviewPage, fetchOverviewWindow, joinPages, parseOverviewPage } = await import("../services/overview");

const QUERY = { teamId: null, area: null, status: null, search: "" };

beforeEach(() => {
  fake = createFake();
});

describe("cursor end", () => {
  it("reads an empty answer as the last page", () => {
    expect(parseOverviewPage([])).toEqual({ rows: [], nextCursor: null });
  });

  it("stops asking once a page has no rows, even if more rows were wanted", async () => {
    fake.state.rpcs.console_group_overview_page = () => [];
    expect(await fetchOverviewWindow("o1", QUERY, 1200)).toEqual({ ok: true, data: { rows: [], nextCursor: null } });
    expect(fake.callsOf("console_group_overview_page")).toHaveLength(1);
  });

  it("returns the error of a later request instead of a shortened list", async () => {
    fake.state.rpcs.console_group_overview_page = () => {
      throw new DbError("down", "08006");
    };
    const result = await fetchOverviewPage("o1", QUERY, null);
    expect(result.ok).toBe(false);
    expect((await fetchOverviewWindow("o1", QUERY, 700)).ok).toBe(false);
  });

  it("adds nothing for a last page that only repeats rows already shown", () => {
    const row = { groupId: "g-1" } as never;
    expect(joinPages([row], [row])).toEqual([row]);
  });
});
