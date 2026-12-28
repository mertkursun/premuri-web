import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiState, mixedFacilityBriefing, mixedFacilityInspection } from "./consoleAiData";
import { createFake, DbError } from "./fakeSupabase";
import { alertRow, memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { hasListChanged, rowHref } = await import("../lib/briefingModel");
const { fetchBriefing } = await import("../services/briefing");
const { fetchAiState } = await import("../services/consoleAi");

const trigger = () => screen.findByRole("button", { name: /^Sabah brifingi/ });
const card = async () => {
  fireEvent.click(await trigger());
  return screen.findByRole("dialog", { name: "Sabah brifingi" });
};
const settingsRow = { id: "o1", name: "Sarmaşık", legal_name: "Sarmaşık Ltd", timezone: "Europe/Istanbul", controller_contact_email: null, visit_location_mode: "off", ai_enabled: true };

beforeEach(() => {
  fake = createFake();
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
  fake.state.tables.org_members = [memberRow("selin", "caregiver")];
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_ai_state = () => aiState();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const duplicateKeys = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter((call) => String(call[0]).includes("same key"));

describe("a facility with both kinds of work", () => {
  beforeEach(() => {
    fake.state.rpcs.console_inspection = () => mixedFacilityInspection("2026-12");
    fake.state.rpcs.console_briefing = () => mixedFacilityBriefing();
  });

  it("is one filter option that shows both sections, with unique keys and whole totals", async () => {
    const errors = vi.spyOn(console, "error");
    await renderConsole("/console/inspection?facility=f1");
    const select = (await screen.findByLabelText("Tesis")) as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(["", "f1"]);
    expect(screen.getByRole("heading", { name: /Bakım merkezi/ })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Huzurevi/ })).toBeTruthy();
    expect(screen.getByText("2", { selector: ".pc-figure" })).toBeTruthy();
    expect(duplicateKeys(errors)).toEqual([]);
  });

  it("draws both briefing sections under their own keys", async () => {
    const errors = vi.spyOn(console, "error");
    await renderConsole("/console");
    const region = await card();
    await within(region).findAllByRole("link");
    expect(duplicateKeys(errors)).toEqual([]);
  });

  it("compares the summary with the section it was written from", async () => {
    const briefing = await fetchBriefing("o1", null);
    if (!briefing) throw new Error("no briefing");
    expect(hasListChanged(briefing, briefing.total, [{ section: "rest_home", facilityId: "f1", code: "care_gap", count: 2 }])).toBe(false);
  });
});

describe("a failed read is not a missing function", () => {
  it("throws, and keeps null for a server without the function", async () => {
    fake.state.rpcs.console_ai_state = () => {
      throw new DbError("down", "08006");
    };
    await expect(fetchAiState("o1")).rejects.toMatchObject({ dbCode: "08006" });
    delete fake.state.rpcs.console_ai_state;
    await expect(fetchAiState("o1")).resolves.toBeNull();
  });

  it("offers a retry on the checklist instead of saying there is no page", async () => {
    fake.state.rpcs.console_ai_state = () => {
      throw new DbError("down", "08006");
    };
    await renderConsole("/console/inspection");
    expect(await screen.findByRole("button", { name: /yeniden dene|tekrar dene/i })).toBeTruthy();
    expect(screen.queryByText(/Bu adreste bir sayfa yok/i)).toBeNull();
  });
});

describe("briefing card", () => {
  it("says the contract has ended, with nothing to retry", async () => {
    fake.state.rpcs.console_briefing = () => {
      throw new DbError("ORG_CONTRACT_INACTIVE");
    };
    await renderConsole("/console");
    const region = await card();
    expect(await within(region).findByText(/sözleşme/i)).toBeTruthy();
    expect(within(region).queryByText("Brifing yüklenemedi.")).toBeNull();
    expect(within(region).getAllByRole("button").map((button) => button.textContent)).toEqual(["Kapat"]);
  });
});

const sos = (id: string, name: string, over: Record<string, unknown> = {}) => alertRow(id, "sos", name, over);
const acked = { status: "acknowledged", acknowledged_by: "u-me", acknowledged_at: new Date().toISOString() };
const briefingWith = (alertIds: string[]) => () => ({
  generated_at: "2026-12-28T05:12:00Z", total: alertIds.length, facility: [],
  home: alertIds.length ? [{ code: "sos", count: alertIds.length, oldest_at: null, alert_ids: alertIds }] : [],
});
const FILTERED = "/console/alerts?section=home&code=sos";

describe("a briefing line on the alerts page", () => {
  beforeEach(() => {
    fake.state.tables.org_alerts = [sos("1", "Fikret Aydın"), sos("2", "Nermin Çelik", acked), sos("3", "Hatice Yıldırım")];
  });

  it("links by section, facility and code; other work keeps its own page", () => {
    expect(rowHref("sos", "home", null)).toBe("/console/alerts?section=home&code=sos");
    expect(rowHref("incident_open", "care_center", "f1")).toBe("/console/alerts?section=care_center&facility=f1&code=incident_open");
    expect(rowHref("count_witness", "care_center", "f1")).toContain("/console/alerts?");
    for (const code of ["visitor_open", "consent_pending", "shift_unassigned"]) expect(rowHref(code, "rest_home", "f1")).not.toContain("alerts");
  });

  it("shows exactly the named alerts, open and acknowledged, until the filter is removed", async () => {
    fake.state.rpcs.console_briefing = briefingWith(["1", "2"]);
    await renderConsole(FILTERED);
    const list = await screen.findByRole("region", { name: "Brifing süzgeci" });
    expect(await within(list).findByText(/Fikret Aydın/)).toBeTruthy();
    expect(within(list).getByText(/Nermin Çelik/)).toBeTruthy();
    expect(within(list).queryByText(/Hatice Yıldırım/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Açık\s*\d*$/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Süzgeci kaldır" }));
    expect(await screen.findByText(/Hatice Yıldırım/)).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Brifing süzgeci" })).toBeNull();
  });

  it("is an empty list when the work is gone", async () => {
    fake.state.rpcs.console_briefing = briefingWith([]);
    await renderConsole(FILTERED);
    expect(await screen.findByText("Bu maddede açık uyarı kalmadı")).toBeTruthy();
    expect(screen.queryByText(/Fikret Aydın/)).toBeNull();
  });

  it("says the filter failed instead of showing every alert", async () => {
    fake.state.rpcs.console_briefing = () => {
      throw new DbError("down", "08006");
    };
    await renderConsole(FILTERED);
    expect(await screen.findByText(/Süzgeç uygulanamadı/, {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByText(/Fikret Aydın/)).toBeNull();
  });
});

describe("consent in facility sections", () => {
  it("is named for residents on the page", async () => {
    fake.state.rpcs.console_inspection = () => ({
      month: "2026-12", generated_at: "2026-12-28T05:12:00Z",
      sections: ["care_center", "rest_home"].map((type) => ({
        type, facility_id: "f1", name: "Çınar",
        rules: [{ rule: "consent_incomplete", status: "missing", scope: "now", count: 2, total: 10, sample_type: "patient", sample_ids: ["p-1"], sample_total: 2 }],
      })),
    });
    await renderConsole("/console/inspection");
    expect(await screen.findAllByRole("rowheader", { name: "Rızası tamamlanmamış sakin" })).toHaveLength(2);
    expect(screen.getByText("2", { selector: ".pc-figure" })).toBeTruthy();
  });
});

describe("audit readiness files", () => {
  it("waits for the names before it prints or downloads", async () => {
    fake.state.rpcs.console_inspection = () => mixedFacilityInspection("2026-12");
    const from = fake.client.from.bind(fake.client);
    vi.spyOn(fake.client, "from").mockImplementation((table: string) => {
      const builder = from(table);
      if (table === "org_patients") builder.then = (() => undefined) as unknown as typeof builder.then;
      return builder;
    });
    await renderConsole("/console/inspection");
    await screen.findByRole("heading", { name: /Huzurevi/ });
    expect((screen.getByRole("button", { name: "Yazdır" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /CSV/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("settings without the briefing", () => {
  it("does not promise a briefing summary", async () => {
    fake.state.tables.organizations = [settingsRow];
    fake.state.rpcs.console_ai_state = () => aiState({ features: ["inspection"] });
    await renderConsole("/console/settings");
    expect(await screen.findByText(/Kapalıyken kurum gruplarında/)).toBeTruthy();
    fireEvent.scroll(window);
    await waitFor(() => expect(fake.callsOf("console_ai_state")).toHaveLength(1));
    expect(screen.queryByText(/brifingi özeti/i)).toBeNull();
  });
});
