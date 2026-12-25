import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { archiveTeam, fetchPatientAreas, fetchTeams, restoreTeam, saveTeam, setTeamMembers, setTeamPatients } = await import("../services/teams");
const { parseBulkAssign } = await import("../services/bulkAssign");
const { teamGap } = await import("../lib/teamModel");

const SQL = Object.values(import.meta.glob<string>(["../../../../premuri/supabase/migrations/20270120000003_*.sql"], { query: "?raw", import: "default", eager: true })).join("\n");

const team = (id: string, name: string, members: string[], patients: string[], over: Record<string, unknown> = {}) => ({
  id, org_id: "o1", name, archived_at: null,
  org_team_members: members.map((member) => ({ org_member_id: `m-${member}` })),
  org_team_patients: patients.map((patient) => ({ org_patient_id: `p-${patient}` })),
  ...over,
});
/* Selin misses one of two patients; Burak has both. */
const GAP = { dry_run: true, assigned: 1, already: 3, to_assign: [{ member_id: "m-selin", group_id: "g-2" }], skipped: [] };
const DONE = { dry_run: true, assigned: 0, already: 4, to_assign: [], skipped: [] };

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver")];
  fake.state.rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }, { member_id: "m-burak", full_name: "Burak Tuna", email: "burak@kurum.com.tr" }]);
  fake.state.tables.org_patients = [patientRow("1", "Ayten Demir", { area_label: "Moda" }), patientRow("2", "Zehra Kılıç", { status: "pending_consent" })];
  fake.state.tables.org_teams = [team("t1", "Kadıköy", ["selin", "burak"], ["1", "2"]), team("t2", "Gece ekibi", ["selin"], []), team("t3", "Eski ekip", [], [], { archived_at: "2026-12-01T10:00:00Z" })];
  fake.state.rpcs.org_apply_team = () => GAP;
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("team services", () => {
  it("reads teams with their members and patients, and areas on their own", async () => {
    expect(await fetchTeams("o1")).toEqual({
      ok: true,
      data: [
        { id: "t1", name: "Kadıköy", isArchived: false, memberIds: ["m-selin", "m-burak"], patientIds: ["p-1", "p-2"] },
        { id: "t2", name: "Gece ekibi", isArchived: false, memberIds: ["m-selin"], patientIds: [] },
        { id: "t3", name: "Eski ekip", isArchived: true, memberIds: [], patientIds: [] },
      ],
    });
    expect(await fetchPatientAreas("o1")).toEqual({ ok: true, data: [{ orgPatientId: "p-1", groupId: "g-1", areaLabel: "Moda" }, { orgPatientId: "p-2", groupId: "g-2", areaLabel: null }] });
  });

  it("writes with the names and parameters of the migration and understands the answers", async () => {
    fake.state.rpcs.org_save_team = () => ({ team_id: "t9", status: "created" });
    fake.state.rpcs.org_archive_team = () => ({ team_id: "t1", status: "archived" });
    fake.state.rpcs.org_restore_team = () => ({ team_id: "t1", status: "already" });
    fake.state.rpcs.org_set_team_members = () => ({ team_id: "t1", count: 2 });
    fake.state.rpcs.org_set_team_patients = () => ({ team_id: "t1", count: 1 });
    expect(await saveTeam("o1", null, "Üsküdar")).toEqual({ ok: true, data: { teamId: "t9" } });
    expect((await archiveTeam("t1")).ok && (await restoreTeam("t1")).ok).toBe(true);
    expect(await setTeamMembers("t1", ["m-selin", "m-burak"])).toEqual({ ok: true, data: { teamId: "t1", count: 2 } });
    expect((await setTeamPatients("t1", ["p-1"])).ok).toBe(true);
    expect(fake.state.calls).toEqual([
      { name: "org_save_team", args: { p_org_id: "o1", p_team_id: null, p_name: "Üsküdar" } },
      { name: "org_archive_team", args: { p_team_id: "t1" } },
      { name: "org_restore_team", args: { p_team_id: "t1" } },
      { name: "org_set_team_members", args: { p_team_id: "t1", p_member_ids: ["m-selin", "m-burak"] } },
      { name: "org_set_team_patients", args: { p_team_id: "t1", p_patient_ids: ["p-1"] } },
    ]);
    if (SQL === "") return;
    for (const call of fake.state.calls) {
      const params = new RegExp(`function public\\.${call.name}\\s*\\(([^)]*)\\)`).exec(SQL)?.[1];
      expect(params, call.name).toBeDefined();
      for (const param of Object.keys(call.args as object)) expect(params, `${call.name}.${param}`).toContain(param);
    }
  });

  it("refuses an answer with an unknown status or field, and passes the server's code on", async () => {
    fake.state.rpcs.org_save_team = () => ({ team_id: "t9", status: "merged" });
    expect((await saveTeam("o1", null, "A")).ok).toBe(false);
    fake.state.rpcs.org_set_team_members = () => ({ team_id: "t1", count: 2, extra: true });
    expect((await setTeamMembers("t1", [])).ok).toBe(false);
    fake.state.rpcs.org_save_team = () => {
      throw new DbError("ORG_TEAM_NAME_TAKEN");
    };
    const taken = await saveTeam("o1", null, "Kadıköy");
    expect(taken.ok ? null : taken.error.code).toBe("ORG_TEAM_NAME_TAKEN");
  });

  it("reads the gap of every member off the preview", () => {
    const preview = parseBulkAssign({ ...GAP, already: 2, skipped: [{ member_id: "m-burak", group_id: "g-2", code: "ORG_CONSENT_REQUIRED" }] });
    if (!preview) throw new Error("fixture");
    const gap = teamGap(preview, ["m-selin", "m-burak"]);
    expect([gap.missing, gap.blocked]).toEqual([1, 1]);
    expect([...gap.byMember]).toEqual([["m-selin", { total: 2, assigned: 1 }], ["m-burak", { total: 2, assigned: 1 }]]);
  });
});

describe("teams page", () => {
  it("explains what a team is when there is none, with a way to start for those who may", async () => {
    fake.state.tables.org_teams = [];
    await renderConsole("/console/teams", "manager");
    expect(await screen.findByText("Henüz ekip yok")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ekip oluştur" })).toBeTruthy();
    cleanup();
    await renderConsole("/console/teams", "coordinator");
    expect(await screen.findByText(/Ekipleri kurum sahibi ve yöneticiler kurar/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ekip oluştur" })).toBeNull();
  });

  it("lists active teams, has no kind column and asks to pick one", async () => {
    await renderConsole("/console/teams");
    expect(await screen.findByRole("link", { name: "Kadıköy" })).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Ekip", "Personel", "Hasta"]);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual(["Gece ekibi", "Kadıköy"]);
    expect(screen.getByText("Ayrıntı için bir ekip seçin.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Etkin/ }).textContent).toContain("2");
    expect(fake.callsOf("org_apply_team")).toEqual([]);
  });

  it("shows the gap of the chosen team from the server's dry run", async () => {
    await renderConsole("/console/teams");
    fireEvent.click(await screen.findByRole("link", { name: "Kadıköy" }));
    expect(window.location.search).toBe("?team=t1");
    expect(await screen.findByText("1 çift henüz atanmadı.")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("Kadıköy");
    expect(fake.callsOf("org_apply_team")).toEqual([{ p_team_id: "t1", p_dry_run: true }]);
    const panel = within(screen.getByRole("region", { name: "Kadıköy" }));
    expect(panel.getByText("2 hastadan 1 hastaya atanmış")).toBeTruthy();
    expect(panel.getByText("2 hastadan 2 hastaya atanmış")).toBeTruthy();
    expect(panel.getByText("Moda")).toBeTruthy();
    expect(panel.getByText("Rıza bekliyor")).toBeTruthy();
    expect(panel.getByText("2 × 2 = 4 çift")).toBeTruthy();
  });

  it("says so when every pair is assigned", async () => {
    fake.state.rpcs.org_apply_team = () => DONE;
    await renderConsole("/console/teams?team=t1");
    expect(await screen.findByText("Tüm çiftler atanmış")).toBeTruthy();
    expect(screen.queryByText(/henüz atanmadı/)).toBeNull();
  });

  it("points a team too large to preview at the bulk screen", async () => {
    fake.state.rpcs.org_apply_team = () => {
      throw new DbError("TEAM_TOO_LARGE");
    };
    await renderConsole("/console/teams?team=t1", "manager");
    expect(await screen.findByText("Bu ekip tek seferde önizlenemeyecek kadar büyük.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Toplu atamada aç" }).getAttribute("href")).toBe("/console/staff/assign?team=t1");
    expect(screen.queryByText(/hastaya atanmış/)).toBeNull();
  });

  it("gives a coordinator the team to read and nothing to press", async () => {
    await renderConsole("/console/teams?team=t1", "coordinator");
    const panel = within(await screen.findByRole("region", { name: "Kadıköy" }));
    expect(panel.getByText("Ayten Demir")).toBeTruthy();
    expect(panel.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Ayrıntıyı kapat"]);
    expect(screen.queryByRole("button", { name: "Ekip oluştur" })).toBeNull();
    expect(fake.callsOf("org_apply_team")).toEqual([]);
    click(/^Arşiv/);
    expect(await screen.findByText("Eski ekip")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /geri al/i })).toBeNull();
  });

  it("creates a team by name only and writes a taken name under the field", async () => {
    fake.state.rpcs.org_save_team = ({ p_name }) => {
      if (p_name === "Kadıköy") throw new DbError("ORG_TEAM_NAME_TAKEN");
      return { team_id: "t9", status: "created" };
    };
    await renderConsole("/console/teams");
    await screen.findByRole("link", { name: "Kadıköy" });
    click("Ekip oluştur");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getAllByRole("textbox")).toHaveLength(1);
    expect(dialog.queryByRole("combobox")).toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Ekibi oluştur" }));
    expect(await dialog.findByText("Ekibe bir ad verin.")).toBeTruthy();
    expect(fake.callsOf("org_save_team")).toEqual([]);
    type("Ekip adı", " Kadıköy ");
    fireEvent.click(dialog.getByRole("button", { name: "Ekibi oluştur" }));
    expect(await dialog.findByText("Bu adla bir ekip var. Başka bir ad seçin.")).toBeTruthy();
    type("Ekip adı", "Üsküdar");
    fireEvent.click(dialog.getByRole("button", { name: "Ekibi oluştur" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fake.callsOf("org_save_team").at(-1)).toEqual({ p_org_id: "o1", p_team_id: null, p_name: "Üsküdar" });
    expect(window.location.search).toBe("?team=t9");
  });

  it("replaces the staff of a team with the selection, the current members arriving selected", async () => {
    fake.state.rpcs.org_set_team_members = () => ({ team_id: "t1", count: 1 });
    await renderConsole("/console/teams?team=t1");
    click(await screen.findByRole("button", { name: "Personeli düzenle" }).then(() => "Personeli düzenle"));
    const dialog = within(screen.getByRole("dialog"));
    const options = await dialog.findAllByRole("option");
    expect(options.map((item) => item.getAttribute("aria-selected"))).toEqual(["true", "true"]);
    fireEvent.click(dialog.getByRole("option", { name: /Burak Tuna/ }));
    fireEvent.click(dialog.getByRole("button", { name: "Değişiklikleri kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_set_team_members")).toEqual([{ p_team_id: "t1", p_member_ids: ["m-selin"] }]));
  });

  it("applies the team only after the preview, and shows who was left", async () => {
    /* A small team is one part: the real run is `org_apply_team_part` from 0, never `org_apply_team(…, false)`. */
    fake.state.rpcs.org_apply_team_part = () => ({ dry_run: false, assigned: 0, already: 3, skipped: [{ member_id: "m-selin", group_id: "g-2", code: "ORG_CONSENT_REQUIRED" }], has_more: false, next_offset: null });
    await renderConsole("/console/teams?team=t1");
    await screen.findByText("1 çift henüz atanmadı.");
    click("Ekibi uygula");
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(await dialog.findByRole("button", { name: "1 atamayı yap" }));
    expect(await dialog.findByText("4 çiftten 3 çift işlendi, 1 çift atlandı. Atlanan çiftlerde hiçbir şey değişmedi.")).toBeTruthy();
    expect(dialog.getByText("Rıza gelince yeniden atayın.")).toBeTruthy();
    expect(fake.callsOf("org_apply_team").filter((args) => !(args as { p_dry_run: boolean }).p_dry_run)).toEqual([]);
    expect(fake.callsOf("org_apply_team_part")).toEqual([{ p_team_id: "t1", p_offset: 0 }]);
  });

  it("draws no empty list in a team without patients", async () => {
    await renderConsole("/console/teams?team=t2");
    const panel = within((await screen.findByRole("button", { name: "Ekibi uygula" })).closest("section") as HTMLElement);
    const lists = panel.getAllByRole("list");
    expect(lists.length).toBeGreaterThan(0);
    expect(lists.every((list) => within(list).queryAllByRole("listitem").length > 0)).toBe(true);
    expect((panel.getAllByRole("list", { hidden: true }).length)).toBe(lists.length + 1);
  });

  it("keeps the apply button open on a team without patients and says what is missing", async () => {
    await renderConsole("/console/teams?team=t2");
    click(await screen.findByRole("button", { name: "Ekibi uygula" }).then(() => "Ekibi uygula"));
    expect(screen.getByText("Bu ekipte henüz hasta yok. Önce hasta ekleyin.").getAttribute("role")).toBe("alert");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fake.callsOf("org_apply_team")).toEqual([]);
  });

  it("archives after naming the team and the consequence, and brings a team back from the archive", async () => {
    fake.state.rpcs.org_archive_team = () => ({ team_id: "t1", status: "archived" });
    fake.state.rpcs.org_restore_team = () => ({ team_id: "t3", status: "restored" });
    await renderConsole("/console/teams?team=t1");
    click(await screen.findByRole("button", { name: "Arşivle" }).then(() => "Arşivle"));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("'Kadıköy' ekibi arşivlensin mi?")).toBeTruthy();
    expect(dialog.getByText("Yapılmış atamalar değişmez. Ekip süzgeçlerden ve toplu atamadan kalkar.")).toBeTruthy();
    expect(dialog.getByText("Bu ekibe bağlı açık kurum acil hatları kapanır ve ailelerin telefonundan kalkar. Ekibi geri alsanız da hatlar kendiliğinden açılmaz.")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Ekibi arşivle" }));
    await waitFor(() => expect(fake.callsOf("org_archive_team")).toEqual([{ p_team_id: "t1" }]));
    fireEvent.click(within(screen.getByRole("group", { name: "Ekip listesi" })).getByRole("button", { name: /^Arşiv/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Eski ekip ekibini geri al" }));
    await waitFor(() => expect(fake.callsOf("org_restore_team")).toEqual([{ p_team_id: "t3" }]));
  });

  describe("after the contract ended", () => {
    const CONTRACT_ENDED = "Kurum sözleşmesi etkin değil. Kurum sahibi Premuri ile iletişime geçmeli.";
    const refuse = () => {
      throw new DbError("ORG_CONTRACT_INACTIVE");
    };

    it("passes the code of every refused team write on", async () => {
      for (const name of ["org_save_team", "org_restore_team", "org_set_team_members", "org_set_team_patients"]) fake.state.rpcs[name] = refuse;
      const results = [await saveTeam("o1", null, "Üsküdar"), await restoreTeam("t3"), await setTeamMembers("t1", ["m-selin"]), await setTeamPatients("t1", ["p-1"])];
      expect(results.map((result) => (result.ok ? null : result.error.messageKey))).toEqual(Array(4).fill("errors.org.ORG_CONTRACT_INACTIVE"));
    });

    it("says so in the create dialog and keeps the name", async () => {
      fake.state.rpcs.org_save_team = refuse;
      await renderConsole("/console/teams");
      await screen.findByRole("link", { name: "Kadıköy" });
      click("Ekip oluştur");
      const dialog = within(screen.getByRole("dialog"));
      type("Ekip adı", "Üsküdar");
      fireEvent.click(dialog.getByRole("button", { name: "Ekibi oluştur" }));
      expect(await dialog.findByText(CONTRACT_ENDED)).toBeTruthy();
      expect((dialog.getByLabelText("Ekip adı") as HTMLInputElement).value).toBe("Üsküdar");
    });

    it("says so when a team is brought back from the archive", async () => {
      fake.state.rpcs.org_restore_team = refuse;
      await renderConsole("/console/teams");
      await screen.findByRole("link", { name: "Kadıköy" });
      fireEvent.click(within(screen.getByRole("group", { name: "Ekip listesi" })).getByRole("button", { name: /^Arşiv/ }));
      fireEvent.click(await screen.findByRole("button", { name: "Eski ekip ekibini geri al" }));
      expect(await screen.findByText(CONTRACT_ENDED)).toBeTruthy();
    });

    it.each([["Personeli düzenle", "org_set_team_members", /Burak Tuna/], ["Hastaları düzenle", "org_set_team_patients", /Zehra Kılıç/]] as const)("says so in the dialog of '%s'", async (button, rpc, option) => {
      fake.state.rpcs[rpc] = refuse;
      await renderConsole("/console/teams?team=t1");
      click(await screen.findByRole("button", { name: button }).then(() => button));
      const dialog = within(screen.getByRole("dialog"));
      fireEvent.click(await dialog.findByRole("option", { name: option }));
      fireEvent.click(dialog.getByRole("button", { name: "Değişiklikleri kaydet" }));
      expect(await dialog.findByText(CONTRACT_ENDED)).toBeTruthy();
      expect(fake.callsOf(rpc)).toHaveLength(1);
    });
  });

  it("is in the menu of every console role, the bulk screen only behind the staff list", async () => {
    await renderConsole("/console/teams", "coordinator");
    const rail = within(screen.getByRole("navigation", { name: /./ }));
    expect(rail.getByRole("link", { name: "Ekipler" }).getAttribute("href")).toBe("/console/teams");
    expect(rail.queryByRole("link", { name: "Toplu atama" })).toBeNull();
  });
});
