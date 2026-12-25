/** QA round (G51), gap plan G09: the skipped pairs of a bulk run as a CSV file. The audit row comes before the file. */
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureDownloads } from "./downloads";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");

const candidate = (id: string, name: string) => ({ org_patient_id: `p-${id}`, group_id: `g-${id}`, display_name: name, external_ref: null, area_label: null, status: "active", has_consent: true, caregiver_count: 3, caregiver_limit: 12, team_ids: [] });
const SKIPPED = [{ member_id: "m-selin", group_id: "g-2", code: "PLAN_LIMIT_CAREGIVERS", limit: 12, current: 12 }];
const option = (name: RegExp) => screen.getByRole("option", { name });

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("selin", "caregiver")];
  fake.state.rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }]);
  fake.state.tables.org_patients = [patientRow("1", "Ayten Demir"), patientRow("2", "Fatma Koç")];
  fake.state.rpcs.console_assign_candidates = () => ({ is_truncated: false, candidates: [candidate("1", "Ayten Demir"), candidate("2", "Fatma Koç")] });
  fake.state.rpcs.org_bulk_assign = ({ p_dry_run }) =>
    p_dry_run
      ? { dry_run: true, assigned: 1, already: 0, to_assign: [{ member_id: "m-selin", group_id: "g-1" }], skipped: SKIPPED }
      : { dry_run: false, assigned: 1, already: 0, skipped: SKIPPED };
});

afterEach(() => {
  cleanup();
  clearFlash();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function runAndOpenCsv() {
  await renderConsole("/console/staff/assign");
  await screen.findByRole("option", { name: /Selin Akın/ });
  await screen.findByRole("option", { name: /Ayten Demir/ });
  fireEvent.click(option(/Selin Akın/));
  fireEvent.click(option(/Ayten Demir/));
  fireEvent.click(option(/Fatma Koç/));
  click("Önizle");
  fireEvent.click(await screen.findByRole("button", { name: "1 atamayı yap" }));
  fireEvent.click(await screen.findByRole("button", { name: "Atlananları indir (CSV)" }));
  await screen.findByRole("dialog", { name: "Atlanan çiftleri indir" });
}

describe("skipped pairs of a bulk run", () => {
  it("writes the audit row first, then hands over one line per skipped pair with its reason", async () => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => null;
    await runAndOpenCsv();
    click("İndir");
    await vi.waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(fake.callsOf("org_log_export")).toEqual([expect.objectContaining({ p_org_id: "o1" })]);
    const text = await downloads.read(0);
    expect(text).toContain("Selin Akın");
    expect(text).toContain("Fatma Koç");
    expect(text).not.toContain("Ayten Demir");
  });

  it("downloads nothing when the audit row cannot be written", async () => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => {
      throw new DbError("down", "08006");
    };
    await runAndOpenCsv();
    click("İndir");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(downloads.files).toHaveLength(0);
  });
});
