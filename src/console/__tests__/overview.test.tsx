import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { alertRow, closedRow, consentRow, linkRow, memberRow, overviewRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { fetchGroupOverview, OVERVIEW_PAGE, parseOverviewRow } = await import("../services/overview");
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
  fake.state.rpcs.console_group_overview = () => ROWS;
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
    fake.state.rpcs.console_group_overview = () => [overviewRow("9", "Yeni Hasta", { priority: 80, has_active_escalation: true })];
    act(() => fake.state.channel?.change());
    expect(await screen.findByText("Yeni Hasta", {}, { timeout: 2000 })).toBeTruthy();
  });

  it("keeps the order while focus is in the table", async () => {
    await renderConsole("/console");
    const link = await screen.findByRole("link", { name: "Nermin Çelik" });
    act(() => link.focus());
    fake.state.rpcs.console_group_overview = () => [...ROWS].reverse();
    act(() => fake.state.channel?.change());
    await waitFor(() => expect(fake.callsOf("console_group_overview").length).toBeGreaterThan(1), { timeout: 2000 });
    expect(names()[0]).toBe("Hatice Yıldırım");
    expect(document.activeElement).toBe(link);
    act(() => link.blur());
    await waitFor(() => expect(names()[0]).toBe("Ayşe Kara"));
  });

  it("explains an empty organization, a quiet day and a failed read", async () => {
    fake.state.rpcs.console_group_overview = () => [];
    await renderConsole("/console");
    expect(await screen.findByText("Henüz hasta grubu yok")).toBeTruthy();
    cleanup();
    fake.state.rpcs.console_group_overview = () => [ROWS[3]];
    fake.state.tables.org_alerts = [];
    await renderConsole("/console?f=problems");
    expect(await screen.findByText(/Şu an açık sorun yok/)).toBeTruthy();
    cleanup();
    fake.state.rpcs.console_group_overview = () => {
      throw new DbError("NOT_ALLOWED", "42501");
    };
    await renderConsole("/console");
    expect(await screen.findByText(/Bu işlem için yetkiniz yok/)).toBeTruthy();
    fake.state.rpcs.console_group_overview = () => ROWS;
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
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    click(/^Rıza$/);
    expect(await screen.findByRole("region", { name: "Rıza bekleyen hasta grupları" })).toBeTruthy();
    await waitFor(() => expect(names()).toEqual(["Işıl Demir"]));
  });
});
