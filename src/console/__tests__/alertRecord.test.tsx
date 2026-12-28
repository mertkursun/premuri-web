import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { alertRow, memberRow, minutesAgo } from "./rows";

/* The link from an opened alert to the record it came from (CARE-HOME-API §13.15). */
let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { alertRecordLink } = await import("../lib/alertRecord");
const { fetchAlertSource, isSourceAlertKind, parseAlertSource } = await import("../services/alertSource");

const INCIDENT = "7b0d3f4e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const UNIT = "2c1e9a70-5b6c-4d7e-9f80-1a2b3c4d5e6f";
const unitAlert = (id: string, kind: string, over: Record<string, unknown> = {}) => ({ ...alertRow(id, kind, "x", { occurred_at: minutesAgo(20) }), group_id: null, org_patients: null, unit_id: UNIT, ...over });
const detail = async (id: string) => {
  await renderConsole("/console/alerts", "manager");
  await waitFor(() => expect(document.querySelector(`[data-alert="${id}"]`)).toBeTruthy());
  fireEvent.click(document.querySelector(`[data-alert="${id}"]`) as HTMLElement);
  return within(await screen.findByRole("region", { name: "Uyarı ayrıntısı" }));
};
const href = (scope: ReturnType<typeof within>, name: string) => scope.getByRole("link", { name }).getAttribute("href");

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("deniz", "manager")];
  fake.state.tables.organizations = [{ id: "o1", facility_mode_from: null }];
});
afterEach(cleanup);

describe("where the record link of an alert goes", () => {
  it("is the record itself with a source that reads as expected, and the list otherwise", () => {
    const at = (kind: Parameters<typeof alertRecordLink>[0], sourceId: string | null, unitId: string | null = null) => alertRecordLink(kind, sourceId === null && unitId === null ? null : { sourceId, unitId });
    expect(at("incident_open", INCIDENT)).toEqual({ href: `/console/incidents?id=${INCIDENT}`, labelKey: "alerts.openIncident" });
    expect(at("incident_family_pending", INCIDENT)?.href).toBe(`/console/incidents?id=${INCIDENT}`);
    expect(at("incident_open", null)).toEqual({ href: "/console/incidents?status=open", labelKey: "alerts.openIncidents" });
    expect(at("incident_open", "not-an-id")?.href).toBe("/console/incidents?status=open");
    expect(at("care_gap", `${UNIT}:2026-12-26`)?.href).toBe(`/console/care?unit=${UNIT}&day=2026-12-26&gaps=1`);
    expect(at("care_gap", null)?.href).toBe("/console/care?gaps=1");
    expect(at("care_gap", `${UNIT}:yesterday`)?.href).toBe("/console/care?gaps=1");
    expect(at("care_gap", "x:2026-12-26")?.href).toBe("/console/care?gaps=1");
    expect(at("care_plan_due", "plan-version", UNIT)?.href).toBe(`/console/care?unit=${UNIT}`);
    expect(at("care_plan_due", null)?.href).toBe("/console/care");
    expect(at("sos", INCIDENT)).toBeNull();
    expect(at("duty_missed", null, UNIT)).toBeNull();
    expect([isSourceAlertKind("care_gap"), isSourceAlertKind("sos"), isSourceAlertKind("return_overdue")]).toEqual([true, false, false]);
    expect(parseAlertSource([])).toBeNull();
    expect(parseAlertSource([{ id: "1", source_id: null, unit_id: null }])).toEqual({ sourceId: null, unitId: null });
  });

  it("reads one row of the alert, and fails as an error the caller can ignore", async () => {
    fake.state.tables.org_alerts = [unitAlert("9", "incident_open", { source_id: INCIDENT }), unitAlert("8", "care_gap", { source_id: `${UNIT}:2026-12-26` })];
    expect(await fetchAlertSource("9")).toEqual({ ok: true, data: { sourceId: INCIDENT, unitId: UNIT } });
    expect((await fetchAlertSource("gone")).ok).toBe(false);
    fake.state.failing.add("org_alerts");
    expect((await fetchAlertSource("9")).ok).toBe(false);
  });
});

describe("the opened alert", () => {
  it("links an incident alert to that incident", async () => {
    fake.state.tables.org_alerts = [unitAlert("9", "incident_open", { source_id: INCIDENT })];
    const panel = await detail("9");
    await waitFor(() => expect(href(panel, "Olayı aç")).toBe(`/console/incidents?id=${INCIDENT}`));
    expect(panel.queryByRole("link", { name: "Açık olayları gör" })).toBeNull();
  });

  it("links a care gap alert to the care day of that unit, and a due plan to its unit", async () => {
    fake.state.tables.org_alerts = [unitAlert("8", "care_gap", { source_id: `${UNIT}:2026-12-26` }), unitAlert("7", "care_plan_due", { source_id: "5d5c2a8e-0000-4000-8000-000000000001" })];
    const gap = await detail("8");
    await waitFor(() => expect(href(gap, "Günlük bakımı aç")).toBe(`/console/care?unit=${UNIT}&day=2026-12-26&gaps=1`));
    cleanup();
    const due = await detail("7");
    await waitFor(() => expect(href(due, "Günlük bakımı aç")).toBe(`/console/care?unit=${UNIT}`));
  });

  it("keeps the list link when the source is not there, and asks nothing for a kind without a record", async () => {
    fake.state.tables.org_alerts = [unitAlert("9", "incident_family_pending", { source_id: null }), alertRow("1", "sos", "Hatice Yıldırım")];
    const panel = await detail("9");
    expect(href(panel, "Açık olayları gör")).toBe("/console/incidents?status=open");
    cleanup();
    fake.state.rpcs.console_group_detail = () => null;
    const reads = () => fake.state.reads.filter((table) => table === "org_alerts").length;
    await renderConsole("/console/alerts", "manager");
    await waitFor(() => expect(document.querySelector('[data-alert="1"]')).toBeTruthy());
    const before = reads();
    fireEvent.click(document.querySelector('[data-alert="1"]') as HTMLElement);
    const sos = within(await screen.findByRole("region", { name: "Uyarı ayrıntısı" }));
    expect(sos.queryByRole("link", { name: /Olay|bakımı aç/ })).toBeNull();
    expect(reads()).toBe(before);
  });
});
