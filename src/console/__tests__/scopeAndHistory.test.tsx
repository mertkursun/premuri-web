import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { consentRow, detailJson, linkRow, memberRow, overviewPage, overviewRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { fetchAssignmentHistory } = await import("../services/audit");
const { areaOptions, memberScope, patientScope } = await import("../lib/scopeModel");

const team = (id: string, name: string, members: string[], patients: string[], archivedAt: string | null = null) => ({
  id, org_id: "o1", name, archived_at: archivedAt,
  org_team_members: members.map((member) => ({ org_member_id: `m-${member}` })),
  org_team_patients: patients.map((patient) => ({ org_patient_id: `p-${patient}` })),
});
const names = () => screen.getAllByRole("rowheader").map((cell) => within(cell).getByRole("link").textContent);
const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const log = (id: number, action: string, over: Record<string, unknown> = {}) => ({ id, org_id: "o1", actor_user_id: "u-me", actor_role: "owner", org_patient_id: "p-1", action, detail: { member_id: "m-selin" }, "detail->>member_id": "m-selin", occurred_at: `2026-12-${10 + id}T07:41:07.000Z`, ...over });

beforeEach(() => {
  fake = createFake();
  /* The server filters now: the stub answers as the function does for the teams and areas of this file. */
  const inTeam: Record<string, string[]> = { t1: ["p-1", "p-2"], t2: ["p-3"] };
  const areaOf: Record<string, string> = { "p-1": "2. kat", "p-2": "3. kat" };
  fake.state.rpcs.console_group_overview_page = ({ p_team_id, p_area }) =>
    overviewPage(
      [overviewRow("1", "Hatice Yıldırım"), overviewRow("2", "Nermin Çelik", { doses_late: 2 }), overviewRow("3", "Ayşe Kara", { doses_late: 1 })].filter(
        (row) => (!p_team_id || (inTeam[String(p_team_id)] ?? []).includes(row.org_patient_id)) && (!p_area || areaOf[row.org_patient_id] === p_area),
      ),
    );
  fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
  fake.state.rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }, { member_id: "m-burak", full_name: "Burak Tuna", email: "burak@kurum.com.tr" }]);
  fake.state.rpcs.org_seat_usage = () => [{ seat_limit: 20, seats_used: 2 }];
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver")];
  fake.state.tables.care_group_members = [linkRow("1", "selin")];
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım", { area_label: "2. kat" }), patientRow("2", "Nermin Çelik", { area_label: "3. kat" }), patientRow("3", "Ayşe Kara")];
  fake.state.tables.org_group_consents = [consentRow("1"), consentRow("2"), consentRow("3")];
  fake.state.tables.org_teams = [team("t1", "Kadıköy", ["selin"], ["1", "2"]), team("t2", "Üsküdar", ["burak"], ["3"]), team("t3", "Eski", ["burak"], ["3"], "2026-12-01T10:00:00Z")];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("scope rules", () => {
  const teams = [{ id: "t1", name: "Kadıköy", isArchived: false, memberIds: ["m-selin"], patientIds: ["p-1", "p-2"] }];
  const areas = [{ orgPatientId: "p-1", groupId: "g-1", areaLabel: "2. kat" }, { orgPatientId: "p-2", groupId: "g-2", areaLabel: "3. kat" }, { orgPatientId: "p-3", groupId: "g-3", areaLabel: null }, { orgPatientId: "p-4", groupId: "g-4", areaLabel: "2. kat" }];
  it("filters the area by area_label only and the team by team membership only", () => {
    expect(areaOptions(areas)).toEqual(["2. kat", "3. kat"]);
    const pass = (filter: { teamId: string | null; area: string | null }) => ["p-1", "p-2", "p-3", "p-4"].filter(patientScope(teams, areas, filter));
    expect(pass({ teamId: null, area: null })).toEqual(["p-1", "p-2", "p-3", "p-4"]);
    expect(pass({ teamId: "t1", area: null })).toEqual(["p-1", "p-2"]);
    expect(pass({ teamId: null, area: "2. kat" })).toEqual(["p-1", "p-4"]);
    expect(pass({ teamId: "t1", area: "2. kat" })).toEqual(["p-1"]);
    expect(["m-selin", "m-burak"].filter(memberScope(teams, { teamId: "t1", area: "2. kat" }))).toEqual(["m-selin"]);
  });
  it("lets everything through for a team or an area nobody has", () => {
    expect(["p-1", "p-3"].filter(patientScope(teams, areas, { teamId: "gone", area: "Bodrum" }))).toEqual(["p-1", "p-3"]);
    expect(["m-burak"].filter(memberScope(teams, { teamId: "gone", area: null }))).toEqual(["m-burak"]);
  });
});

describe("team and area filters on the lists", () => {
  it("narrows the staff list by team, keeps the choice in the address and offers no area", async () => {
    await renderConsole("/console/staff");
    await screen.findByRole("link", { name: "Burak Tuna" });
    expect(screen.getByText("Süzgeç yalnız listeyi daraltır; yetki vermez ve almaz.")).toBeTruthy();
    expect(screen.queryByLabelText("Bölge / birim")).toBeNull();
    expect(within(screen.getByLabelText("Ekip")).getAllByRole("option").map((option) => option.textContent)).toEqual(["Tüm ekipler", "Kadıköy", "Üsküdar"]);
    choose("Ekip", "t1");
    expect(window.location.search).toBe("?team=t1");
    await waitFor(() => expect(names()).toEqual(["Selin Akın"]));
    choose("Ekip", "");
    expect(window.location.search).toBe("");
    await waitFor(() => expect(names()).toHaveLength(2));
    expect(screen.getByRole("link", { name: "Toplu atama" }).getAttribute("href")).toBe("/console/staff/assign");
  });

  it("leaves a list without teams and areas as it was, also when the read fails", async () => {
    fake.state.tables.org_teams = [];
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
    await renderConsole("/console/staff?team=t1");
    await screen.findByRole("link", { name: "Burak Tuna" });
    expect(screen.queryByRole("group", { name: "Liste süzgeçleri" })).toBeNull();
    expect(names()).toHaveLength(2);
    cleanup();
    fake.state.failing.add("org_teams");
    await renderConsole("/console/staff");
    await screen.findByRole("link", { name: "Burak Tuna" });
    expect(screen.queryByRole("group", { name: "Liste süzgeçleri" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("narrows the overview and its counters, and keeps the filter when a tile is pressed", async () => {
    await renderConsole("/console?team=t1", "coordinator");
    await screen.findByText("Nermin Çelik");
    expect(names()).toEqual(["Hatice Yıldırım", "Nermin Çelik"]);
    fireEvent.click(screen.getByRole("button", { name: /^Doz/ }));
    expect(window.location.search).toBe("?f=dose&team=t1");
    expect(names()).toEqual(["Nermin Çelik"]);
    choose("Bölge / birim", "2. kat");
    expect(new URLSearchParams(window.location.search).get("area")).toBe("2. kat");
    choose("Ekip", "t2");
    expect(await screen.findByText("Bu süzgece uyan kayıt yok.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Süzgeçleri temizle" }));
    await waitFor(() => expect(names()).toEqual(["Nermin Çelik", "Ayşe Kara"]));
    expect(window.location.search).toBe("?f=dose");
  });

  it("narrows the patient register by area and shows the area as a column without a way to edit it", async () => {
    await renderConsole("/console?view=manage");
    await screen.findByRole("row", { name: /Hatice Yıldırım/ });
    expect(screen.getByRole("columnheader", { name: "Bölge / birim" })).toBeTruthy();
    expect(screen.getByRole("row", { name: /Hatice Yıldırım/ }).textContent).toContain("2. kat");
    choose("Bölge / birim", "3. kat");
    await waitFor(() => expect(names()).toEqual(["Nermin Çelik"]));
    expect(window.location.search).toContain("area=3.+kat");
    expect(screen.queryByRole("textbox", { name: /Bölge/ })).toBeNull();
  });
});

describe("assignment history", () => {
  it("reads the assign and remove rows of a person or of a patient", async () => {
    fake.state.tables.org_access_log = [log(1, "staff_assign"), log(2, "staff_unassign"), log(3, "view_patient"), log(4, "staff_assign", { org_patient_id: "p-2", "detail->>member_id": "m-burak", detail: { member_id: "m-burak" } })];
    const person = await fetchAssignmentHistory("o1", { memberId: "m-selin" });
    expect(person.ok ? person.data.map((entry) => [entry.id, entry.action]) : null).toEqual([[2, "staff_unassign"], [1, "staff_assign"]]);
    const patient = await fetchAssignmentHistory("o1", { orgPatientId: "p-2" });
    expect(patient.ok ? patient.data.map((entry) => entry.detail.member_id) : null).toEqual(["m-burak"]);
  });

  it("shows on the person's page what was assigned and removed, when and by whom", async () => {
    fake.state.rpcs.org_family_seats = () => [];
    fake.state.tables.org_access_log = [log(1, "staff_assign"), log(2, "staff_unassign", { actor_user_id: "u-burak" })];
    await renderConsole("/console/staff/m-selin", "manager");
    const history = within(await screen.findByRole("region", { name: "Atama geçmişi" }));
    const rows = await history.findAllByRole("listitem");
    expect(rows.map((row) => row.textContent?.replace(/\s+/g, " "))).toEqual([expect.stringMatching(/^Atama kaldırıldı ?Hatice Yıldırım ?Burak Tuna · /), expect.stringMatching(/^Atandı ?Hatice Yıldırım ?Siz · /)]);
  });

  it("names the person on the patient's page and says so when there is nothing", async () => {
    fake.state.tables.org_access_log = [log(1, "staff_assign", { "detail->>member_id": undefined })];
    await renderConsole("/console/patients/g-1");
    const history = within(await screen.findByRole("region", { name: "Atama geçmişi" }));
    expect((await history.findByRole("listitem")).textContent).toContain("Selin Akın");
    cleanup();
    fake.state.tables.org_access_log = [];
    await renderConsole("/console/patients/g-1", "manager");
    expect(await screen.findByText("Bu hasta için kayıtlı atama ya da kaldırma yok.")).toBeTruthy();
  });

  it("is neither read nor shown for a coordinator", async () => {
    fake.state.tables.org_access_log = [log(1, "staff_assign")];
    await renderConsole("/console/patients/g-1", "coordinator");
    await screen.findByRole("heading", { name: "Hatice Yıldırım" });
    expect(screen.queryByText("Atama geçmişi")).toBeNull();
    expect(fake.state.reads).not.toContain("org_access_log");
  });
});
