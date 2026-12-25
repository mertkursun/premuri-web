import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { alertRow, closedRow, consentRow, linkRow, memberRow, overviewPage, overviewRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { fetchGroupOverview, fetchOverviewPage, fetchOverviewWindow, OVERVIEW_PAGE, parseOverviewPage, parseOverviewRow } = await import("../services/overview");
const { countKinds, filterRows, nextSort, parseFilter, sortRows, toPanelRows } = await import("../lib/overviewModel");
const { windowFor } = await import("../hooks/useRowWindow");

const ROWS = [
  overviewRow("1", "Hatice Yıldırım", { priority: 100, has_open_sos: true, doses_late: 1 }),
  overviewRow("2", "Nermin Çelik", { priority: 40, doses_late: 2 }),
  closedRow("3", "Mehmet Aksoy"),
  overviewRow("4", "Ayşe Kara", { open_visit_caregiver: "Selin A." }),
];
const names = () => screen.getAllByRole("rowheader").map((cell) => within(cell).getByRole("link").textContent);

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => overviewPage(ROWS);
  fake.state.tables.org_alerts = [alertRow("1", "sos", "Hatice Yıldırım")];
});
afterEach(cleanup);

describe("overview service", () => {
  it("reads page after page with the RPC's own names until a short page, and keeps a moved row once", async () => {
    const full = Array.from({ length: OVERVIEW_PAGE }, (_, i) => overviewRow(`a${i}`, `Hasta ${i}`));
    fake.state.rpcs.console_group_overview = ({ p_offset }) => (p_offset === 0 ? full : [full[0], overviewRow("last", "Son")]);
    const result = await fetchGroupOverview("o1");
    expect(fake.callsOf("console_group_overview")).toEqual([
      { p_org_id: "o1", p_limit: 500, p_offset: 0 },
      { p_org_id: "o1", p_limit: 500, p_offset: 500 },
    ]);
    expect(result.ok && result.data.rows.length).toBe(501);
  });

  it("drops rows that do not fit and keeps closed metrics null", () => {
    expect(parseOverviewRow({ ...overviewRow("1", "A"), group_id: 5 })).toBeNull();
    expect(parseOverviewRow(closedRow("1", "A"))).toMatchObject({ dosesPlanned: null, lastCheckinAt: null, hasAccess: false });
  });
});

describe("paged overview service", () => {
  const NONE = { teamId: null, area: null, status: null, search: "" };
  const CURSOR = { p: 0, t: null, n: "Hasta 99", id: "p-a99" };
  const many = (from: number, count: number) => Array.from({ length: count }, (_, i) => overviewRow(`a${from + i}`, `Hasta ${from + i}`));

  it("sends the parameters of the migration and hands the cursor back as it came", async () => {
    fake.state.rpcs.console_group_overview_page = ({ p_cursor }) => (p_cursor ? overviewPage(many(100, 3)) : overviewPage(many(0, 100), CURSOR));
    const first = await fetchOverviewPage("o1", { teamId: "t1", area: "2. kat", status: "active", search: "ay%e" }, null);
    expect(first.ok && first.data.nextCursor).toEqual(CURSOR);
    const second = await fetchOverviewPage("o1", NONE, first.ok ? first.data.nextCursor : null);
    expect(second.ok && [second.data.rows.length, second.data.nextCursor]).toEqual([3, null]);
    expect(fake.callsOf("console_group_overview_page")).toEqual([
      { p_org_id: "o1", p_limit: 100, p_cursor: null, p_team_id: "t1", p_area: "2. kat", p_status: "active", p_search: "ay%e" },
      { p_org_id: "o1", p_limit: 100, p_cursor: CURSOR, p_team_id: null, p_area: null, p_status: null, p_search: null },
    ]);
  });

  it("refuses a page with an unknown field, a row that does not fit, a missing or a misshapen cursor", () => {
    expect(parseOverviewPage(overviewPage([overviewRow("1", "A")]))).toMatchObject({ nextCursor: null, rows: [{ groupId: "g-1" }] });
    expect(parseOverviewPage([])).toEqual({ rows: [], nextCursor: null });
    expect(parseOverviewPage([overviewRow("1", "A")])).toBeNull();
    expect(parseOverviewPage(overviewPage([{ ...overviewRow("1", "A"), extra: 1 }]))).toBeNull();
    expect(parseOverviewPage(overviewPage([{ ...overviewRow("1", "A"), group_id: 5 }]))).toBeNull();
    expect(parseOverviewPage([{ ...overviewRow("1", "A"), next_cursor: "abc" }])).toBeNull();
    expect(parseOverviewPage({ rows: [] })).toBeNull();
  });

  it("reads a loaded window again in one request up to 500 rows, and keeps a moved row once", async () => {
    fake.state.rpcs.console_group_overview_page = ({ p_limit, p_cursor }) => (p_cursor ? overviewPage([overviewRow("a0", "Hasta 0"), ...many(500, 199)]) : overviewPage(many(0, Number(p_limit)), CURSOR));
    const small = await fetchOverviewWindow("o1", NONE, 300);
    expect(fake.callsOf("console_group_overview_page").map((args) => (args as { p_limit: number }).p_limit)).toEqual([300]);
    expect(small.ok && [small.data.rows.length, small.data.nextCursor]).toEqual([300, CURSOR]);
    const large = await fetchOverviewWindow("o1", NONE, 700);
    expect(fake.callsOf("console_group_overview_page").map((args) => (args as { p_limit: number }).p_limit)).toEqual([300, 500, 200]);
    expect(large.ok && [large.data.rows.length, large.data.nextCursor]).toEqual([699, null]);
    fake.state.rpcs.console_group_overview_page = () => {
      throw new DbError("INVALID_INPUT");
    };
    const refused = await fetchOverviewWindow("o1", NONE, 0);
    expect(!refused.ok && refused.error.code).toBe("INVALID_INPUT");
  });
});

describe("overview rules", () => {
  const rows = toPanelRows(ROWS.flatMap((row) => parseOverviewRow(row) ?? []), []);
  it("counts every problem of a group, not only the first", () => {
    expect(countKinds(rows)).toEqual({ sos: 1, checkin: 0, visit: 0, dose: 2, stock: 0, consent: 1, ok: 1 });
    expect(filterRows(rows, "problems").map((row) => row.patientDisplayName)).toEqual(["Hatice Yıldırım", "Nermin Çelik"]);
  });
  it("sorts Turkish names and puts empty values last both ways", () => {
    expect(sortRows(rows, { id: "patient", direction: "ascending" })[0]?.patientDisplayName).toBe("Ayşe Kara");
    for (const direction of ["ascending", "descending"] as const) expect(sortRows(rows, { id: "visit", direction })[0]?.patientDisplayName).toBe("Ayşe Kara");
    expect(nextSort(nextSort(nextSort(null, "visit"), "visit"), "visit")).toBeNull();
    expect(parseFilter("drop table")).toBeNull();
  });
  it("renders only a window of a long list", () => {
    expect(windowFor(5600, 560, 2000, 56)).toEqual({ start: 92, end: 118 });
    expect(windowFor(0, 560, 5, 56)).toEqual({ start: 0, end: 5 });
  });
});

describe("overview page", () => {
  it("shows the server's priority order and closes the cells of a group without consent", async () => {
    await renderConsole("/console", "coordinator");
    await screen.findByText("Nermin Çelik");
    expect(names()).toEqual(["Hatice Yıldırım", "Nermin Çelik", "Mehmet Aksoy", "Ayşe Kara"]);
    expect(within(screen.getByRole("row", { name: /Mehmet Aksoy/ })).getAllByText("Kapalı")).toHaveLength(3);
    expect(screen.getByRole("row", { name: /Ayşe Kara/ }).textContent).toContain("Selin A. içeride");
  });

  it("filters from a tile, writes the filter to the address and clears it again", async () => {
    await renderConsole("/console");
    await screen.findByText("Nermin Çelik");
    fireEvent.click(screen.getByRole("button", { name: /^Doz/ }));
    expect(window.location.search).toBe("?f=dose");
    expect(names()).toEqual(["Hatice Yıldırım", "Nermin Çelik"]);
    click(/^Stok/);
    click("Süzgeçleri temizle");
    expect(names()).toHaveLength(4);
  });

  it("offers a way back to the priority order after sorting", async () => {
    await renderConsole("/console");
    await screen.findByText("Nermin Çelik");
    fireEvent.click(within(screen.getByRole("columnheader", { name: "Hasta" })).getByRole("button"));
    expect(names()[0]).toBe("Ayşe Kara");
    expect(screen.getByRole("columnheader", { name: "Hasta" }).getAttribute("aria-sort")).toBe("ascending");
    click("Öncelik sırasına dön");
    expect(names()[0]).toBe("Hatice Yıldırım");
  });

  it("acknowledges the group's alert from the row", async () => {
    fake.state.rpcs.acknowledge_org_alert = () => {
      fake.state.tables.org_alerts = [alertRow("1", "sos", "Hatice Yıldırım", { status: "acknowledged" })];
      return "acknowledged";
    };
    await renderConsole("/console");
    fireEvent.click(await screen.findByRole("button", { name: "Hatice Yıldırım: ilgileniyorum" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Hatice Yıldırım: ilgileniyorum" })).toBeNull());
    expect(fake.callsOf("acknowledge_org_alert")).toEqual([{ p_alert_id: "1" }]);
  });

  it("reads again when an alert arrives", async () => {
    await renderConsole("/console");
    await screen.findByText("Nermin Çelik");
    fake.state.rpcs.console_group_overview_page = () => overviewPage([overviewRow("9", "Yeni Hasta", { priority: 80, has_active_escalation: true })]);
    act(() => fake.state.channel?.change());
    expect(await screen.findByText("Yeni Hasta", {}, { timeout: 2000 })).toBeTruthy();
  });

  it("keeps the order while focus is in the table", async () => {
    await renderConsole("/console");
    const link = await screen.findByRole("link", { name: "Nermin Çelik" });
    act(() => link.focus());
    fake.state.rpcs.console_group_overview_page = () => overviewPage([...ROWS].reverse());
    act(() => fake.state.channel?.change());
    await waitFor(() => expect(fake.callsOf("console_group_overview_page").length).toBeGreaterThan(1), { timeout: 2000 });
    expect(names()[0]).toBe("Hatice Yıldırım");
    expect(document.activeElement).toBe(link);
    act(() => link.blur());
    await waitFor(() => expect(names()[0]).toBe("Ayşe Kara"));
  });

  it("explains an empty organization, a quiet day and a failed read", async () => {
    fake.state.rpcs.console_group_overview_page = () => [];
    await renderConsole("/console");
    expect(await screen.findByText("Henüz hasta grubu yok")).toBeTruthy();
    cleanup();
    fake.state.rpcs.console_group_overview_page = () => overviewPage([ROWS[3]]);
    fake.state.tables.org_alerts = [];
    await renderConsole("/console?f=problems");
    expect(await screen.findByText(/Şu an açık sorun yok/)).toBeTruthy();
    cleanup();
    fake.state.rpcs.console_group_overview_page = () => {
      throw new DbError("NOT_ALLOWED", "42501");
    };
    await renderConsole("/console");
    expect(await screen.findByText(/Bu işlem için yetkiniz yok/)).toBeTruthy();
    fake.state.rpcs.console_group_overview_page = () => overviewPage(ROWS);
    click("Yeniden dene");
    expect(await screen.findByText("Nermin Çelik")).toBeTruthy();
  });
});

describe("management view", () => {
  it("joins register, consent and staff without any clinical read", async () => {
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım"), patientRow("2", "Işıl Demir", { status: "pending_consent" }), patientRow("3", "Kapanan Grup", { status: "archived" })];
    fake.state.tables.org_group_consents = [consentRow("1", { method: "written_attestation" })];
    fake.state.tables.care_group_members = [linkRow("1", "selin", "admin"), linkRow("1", "burak")];
    fake.state.tables.org_members = [memberRow("selin", "caregiver")];
    fake.state.tables.member_profiles = [{ id: "u-selin", full_name: "Selin Akın" }];
    await renderConsole("/console?view=manage");
    const row = await screen.findByRole("row", { name: /Hatice Yıldırım/ });
    await waitFor(() => expect(row.textContent).toContain("Selin Akın"));
    expect(row.textContent).toContain("Yazılı beyan");
    expect(names()).toEqual(["Hatice Yıldırım", "Işıl Demir"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ışıl" } });
    expect(names()).toEqual(["Işıl Demir"]);
    expect(fake.callsOf("console_group_overview")).toEqual([]);
    expect(fake.callsOf("console_group_overview_page")).toEqual([]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    click(/^Rıza$/);
    expect(await screen.findByRole("region", { name: "Rıza bekleyen hasta grupları" })).toBeTruthy();
    await waitFor(() => expect(names()).toEqual(["Işıl Demir"]));
  });
});

describe("overview paging", () => {
  const CURSOR = { p: 0, t: null, n: "Hasta 99", id: "p-b99" };
  const page = (from: number, count: number) => Array.from({ length: count }, (_, i) => overviewRow(`b${from + i}`, `Hasta ${String(from + i).padStart(3, "0")}`));
  const calls = () => fake.callsOf("console_group_overview_page") as { p_limit: number; p_cursor: unknown; p_status: unknown; p_search: unknown }[];
  const twoPages = () => {
    fake.state.tables.org_alerts = [];
    fake.state.rpcs.console_group_overview_page = ({ p_limit, p_cursor }) => (p_cursor ? overviewPage(page(100, 20)) : Number(p_limit) > 100 ? overviewPage(page(0, 120)) : overviewPage(page(0, 100), CURSOR));
  };

  it("says that the list is partial, loads the next page with the server's cursor and then stops offering more", async () => {
    twoPages();
    await renderConsole("/console");
    expect(await screen.findByText(/Öncelik sırasındaki ilk 100 hasta grubu gösteriliyor/)).toBeTruthy();
    expect(screen.getByText(/100 \/ 100 yüklendi · devamı var/)).toBeTruthy();
    expect(calls()).toEqual([{ p_org_id: "o1", p_limit: 100, p_cursor: null, p_team_id: null, p_area: null, p_status: null, p_search: null }]);
    click("Daha fazla yükle");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Daha fazla yükle" })).toBeNull());
    expect(calls()[1]).toMatchObject({ p_limit: 100, p_cursor: CURSOR });
    expect(screen.queryByText(/Öncelik sırasındaki ilk/)).toBeNull();
    expect(screen.getByText(/^120 \/ 120 · son kontrol/)).toBeTruthy();
    expect(calls()).toHaveLength(2);
  });

  it("refreshes the loaded rows with one audited read, not one per page", async () => {
    twoPages();
    await renderConsole("/console");
    await screen.findByRole("button", { name: "Daha fazla yükle" });
    click("Daha fazla yükle");
    await waitFor(() => expect(calls()).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Daha fazla yükle" })).toBeNull());
    act(() => fake.state.channel?.change());
    await waitFor(() => expect(calls()).toHaveLength(3), { timeout: 2000 });
    expect(calls()[2]).toMatchObject({ p_limit: 120, p_cursor: null });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(calls()).toHaveLength(3);
  });

  it("keeps the loaded rows when a further page fails, and starts again when the server refuses the cursor", async () => {
    twoPages();
    const answer = fake.state.rpcs.console_group_overview_page;
    await renderConsole("/console");
    await screen.findByRole("button", { name: "Daha fazla yükle" });
    fake.state.rpcs.console_group_overview_page = (args) => {
      if (args.p_cursor) throw new DbError("NOT_ALLOWED", "42501");
      return answer?.(args);
    };
    click("Daha fazla yükle");
    expect(await screen.findByText(/Bu işlem için yetkiniz yok/)).toBeTruthy();
    expect(screen.getByText(/100 \/ 100 yüklendi/)).toBeTruthy();
    fake.state.rpcs.console_group_overview_page = (args) => {
      if (args.p_cursor) throw new DbError("INVALID_INPUT");
      return answer?.(args);
    };
    click("Daha fazla yükle");
    expect(await screen.findByText(/Liste değiştiği için baştan yüklendi/)).toBeTruthy();
    await waitFor(() => expect(calls().at(-1)).toMatchObject({ p_limit: 100, p_cursor: null }));
    expect(await screen.findByText(/100 \/ 100 yüklendi/)).toBeTruthy();
  });

  it("sends status and a settled, trimmed search to the server and offers the way out of an empty answer", async () => {
    fake.state.rpcs.console_group_overview_page = ({ p_status, p_search }) => overviewPage(p_search ? [] : p_status ? [ROWS[2]] : ROWS);
    await renderConsole("/console");
    await screen.findByText("Nermin Çelik");
    fireEvent.change(screen.getByLabelText("Durum"), { target: { value: "pending_consent" } });
    await waitFor(() => expect(names()).toEqual(["Mehmet Aksoy"]));
    expect(calls().at(-1)).toMatchObject({ p_status: "pending_consent", p_search: null, p_cursor: null });
    const box = screen.getByRole("searchbox");
    expect(box.getAttribute("maxlength")).toBe("80");
    const before = calls().length;
    fireEvent.change(box, { target: { value: "  z" } });
    fireEvent.change(box, { target: { value: "  ze" } });
    fireEvent.change(box, { target: { value: "  zey%  " } });
    expect(await screen.findByText("Bu arama ve süzgeçlere uyan hasta grubu yok.", {}, { timeout: 2000 })).toBeTruthy();
    expect(calls().slice(before)).toEqual([expect.objectContaining({ p_status: "pending_consent", p_search: "zey%" })]);
    click("Süzgeçleri temizle");
    expect(await screen.findByText("Nermin Çelik", {}, { timeout: 2000 })).toBeTruthy();
    expect(screen.queryByText("Henüz hasta grubu yok")).toBeNull();
  });

  it("offers to drop the filters when the server refuses them", async () => {
    fake.state.rpcs.console_group_overview_page = ({ p_status }) => {
      if (p_status) throw new DbError("INVALID_INPUT");
      return overviewPage(ROWS);
    };
    await renderConsole("/console");
    await screen.findByText("Nermin Çelik");
    fireEvent.change(screen.getByLabelText("Durum"), { target: { value: "active" } });
    expect(await screen.findByText(/Girilen bilgilerden biri kabul edilmedi/)).toBeTruthy();
    click("Süzgeçleri temizle");
    expect(await screen.findByText("Nermin Çelik")).toBeTruthy();
  });
});
