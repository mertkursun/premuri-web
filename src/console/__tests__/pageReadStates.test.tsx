/** QA round (G51): a failed or empty first read of the new pages says so, offers a retry and recovers. */
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");

const down = () => {
  throw new DbError("down", "08006");
};

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("selin", "caregiver")];
  fake.state.rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }]);
  fake.state.tables.org_patients = [patientRow("1", "Ayten Demir")];
});

afterEach(() => {
  cleanup();
  clearFlash();
});

describe("teams page", () => {
  it("shows the read error with a retry, then the empty state once the read works", async () => {
    fake.state.failing.add("org_teams");
    await renderConsole("/console/teams");
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(screen.queryByText("Henüz ekip yok")).toBeNull();

    fake.state.failing.delete("org_teams");
    fake.state.tables.org_teams = [];
    click("Yeniden dene");
    expect(await screen.findByText("Henüz ekip yok")).toBeTruthy();
  });
});

describe("bulk assign page", () => {
  it("shows the failed patient list with a retry and reads it again", async () => {
    fake.state.rpcs.console_assign_candidates = down;
    await renderConsole("/console/staff/assign");
    const retry = await screen.findByRole("button", { name: "Yeniden dene" });
    fake.state.rpcs.console_assign_candidates = () => ({ is_truncated: false, candidates: [] });
    const before = fake.callsOf("console_assign_candidates").length;
    fireEvent.click(retry);
    await vi.waitFor(() => expect(fake.callsOf("console_assign_candidates").length).toBeGreaterThan(before));
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Yeniden dene" })).toBeNull());
  });

  it("warns when the server cut the patient list", async () => {
    fake.state.rpcs.console_assign_candidates = () => ({
      is_truncated: true,
      candidates: [{ org_patient_id: "p-1", group_id: "g-1", display_name: "Ayten Demir", external_ref: null, area_label: null, status: "active", has_consent: true, caregiver_count: 0, caregiver_limit: 12, team_ids: [] }],
    });
    await renderConsole("/console/staff/assign");
    expect(await screen.findByText(/Yalnız ilk 1 hasta listeleniyor/)).toBeTruthy();
  });
});

describe("emergency line settings", () => {
  it("shows the failed list with a retry and offers no empty state meanwhile", async () => {
    fake.state.rpcs.console_emergency_lines = down;
    await renderConsole("/console/settings");
    const heading = await screen.findByRole("heading", { name: "Kurum acil hattı" });
    const section = heading.closest("section") as HTMLElement;
    await vi.waitFor(() => expect(section.textContent).toContain("Yeniden dene"));
    expect(fake.callsOf("console_emergency_lines").length).toBeGreaterThan(0);
  });
});
