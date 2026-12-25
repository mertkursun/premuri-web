import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, detailJson, memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { fetchEmergencyLines, fetchGroupContacts, parseGroupContacts, parseLine, saveEmergencyLine, takenLabelOf } = await import("../services/contacts");
const { toE164 } = await import("../lib/phone");

const SQL = Object.values(import.meta.glob<string>("../../../../premuri/supabase/migrations/20270120000008_*.sql", { query: "?raw", import: "default", eager: true })).join("\n");

const line = (id: string, label: string, over: Record<string, unknown> = {}) => ({ line_id: id, label, phone: "+902165550123", team_id: null, is_active: true, created_at: "2026-12-20T09:00:00Z", group_count: 214, ...over });
const LINES = [line("l1", "7/24 Nöbet hattı"), line("l2", "Kadıköy hemşire odası", { phone: "+902165550140", team_id: "t1", group_count: 12 }), line("l3", "Eski santral", { phone: "+902165550010", is_active: false, group_count: 0 })];
const CONTACTS = {
  line: { label: "7/24 Nöbet hattı", phone: "+902165550123" },
  contacts: [
    { id: "c1", name: "Emre Demir", relationship: "Oğlu", phone: "+905325550101", is_linked: true },
    { id: "c2", name: "Sevgi Yılmaz", relationship: null, phone: "+905325550102", is_linked: false },
  ],
};
const team = (id: string, name: string, archivedAt: string | null = null) => ({ id, org_id: "o1", name, archived_at: archivedAt, org_team_members: [], org_team_patients: [] });
/** An error as PostgREST hands it over: the detail of the exception arrives as `details`. */
const taken = (label?: string) => Object.assign(new DbError("ORG_LINE_SCOPE_TAKEN"), label ? { details: JSON.stringify({ label }) } : {});

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
  fake.state.rpcs.console_emergency_lines = () => LINES;
  fake.state.rpcs.console_group_contacts = () => CONTACTS;
  fake.state.tables.org_members = [memberRow("deniz", "owner")];
  fake.state.tables.org_patients = [patientRow("1", "Ayten Demir")];
  fake.state.tables.org_group_consents = [consentRow("1")];
  fake.state.tables.org_teams = [team("t1", "Kadıköy"), team("t2", "Gece ekibi"), team("t3", "Eski ekip", "2026-12-01T10:00:00Z")];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("emergency line and contact services", () => {
  it("calls the functions with the names and parameters of the migration", async () => {
    fake.state.rpcs.org_save_emergency_line = () => ({ line_id: "l9", status: "created" });
    expect((await fetchEmergencyLines("o1")).ok).toBe(true);
    expect(await saveEmergencyLine("o1", { lineId: null, label: "Gece santrali", phone: "+902165550123", teamId: "t1", isActive: true })).toEqual({ ok: true, data: { lineId: "l9", status: "created" } });
    expect((await fetchGroupContacts("g-1")).ok).toBe(true);
    expect(fake.state.calls).toEqual([
      { name: "console_emergency_lines", args: { p_org_id: "o1" } },
      { name: "org_save_emergency_line", args: { p_org_id: "o1", p_line_id: null, p_label: "Gece santrali", p_phone: "+902165550123", p_team_id: "t1", p_is_active: true } },
      { name: "console_group_contacts", args: { p_group_id: "g-1" } },
    ]);
    if (SQL === "") return;
    for (const call of fake.state.calls) {
      const params = new RegExp(`function public\\.${call.name}\\s*\\(([^)]*)\\)`).exec(SQL)?.[1];
      expect(params, call.name).toBeDefined();
      for (const param of Object.keys(call.args as object)) expect(params, `${call.name}.${param}`).toContain(param);
    }
    for (const status of ["created", "saved", "closed", "opened"]) expect(SQL).toContain(`'${status}'`);
    for (const key of ["'id'", "'name'", "'relationship'", "'phone'", "'is_linked'", "'line'", "'contacts'"]) expect(SQL).toContain(key);
  });

  it("turns the answers into the console's own shapes", async () => {
    expect(await fetchEmergencyLines("o1")).toEqual({
      ok: true,
      data: [
        { lineId: "l1", label: "7/24 Nöbet hattı", phone: "+902165550123", teamId: null, isActive: true, createdAt: "2026-12-20T09:00:00Z", groupCount: 214 },
        { lineId: "l2", label: "Kadıköy hemşire odası", phone: "+902165550140", teamId: "t1", isActive: true, createdAt: "2026-12-20T09:00:00Z", groupCount: 12 },
        { lineId: "l3", label: "Eski santral", phone: "+902165550010", teamId: null, isActive: false, createdAt: "2026-12-20T09:00:00Z", groupCount: 0 },
      ],
    });
    expect(parseGroupContacts(CONTACTS)).toEqual({
      line: { label: "7/24 Nöbet hattı", phone: "+902165550123" },
      contacts: [
        { id: "c1", name: "Emre Demir", relationship: "Oğlu", phone: "+905325550101", isLinked: true },
        { id: "c2", name: "Sevgi Yılmaz", relationship: null, phone: "+905325550102", isLinked: false },
      ],
    });
    expect(parseGroupContacts({ line: null, contacts: [] })).toEqual({ line: null, contacts: [] });
  });

  it("refuses an answer of a shape nobody agreed on", async () => {
    expect(parseLine({ ...line("l1", "Hat"), email: "a@b.c" })).toBeNull();
    expect(parseLine({ ...line("l1", "Hat"), is_active: "true" })).toBeNull();
    expect(parseLine({ ...line("l1", "Hat"), group_count: null })).toBeNull();
    expect(parseGroupContacts({ ...CONTACTS, total: 2 })).toBeNull();
    expect(parseGroupContacts({ line: { label: "Hat" }, contacts: [] })).toBeNull();
    expect(parseGroupContacts({ line: null, contacts: [{ ...CONTACTS.contacts[0], email: "emre@example.com" }] })).toBeNull();
    expect(parseGroupContacts({ line: null, contacts: [{ ...CONTACTS.contacts[0], is_linked: null }] })).toBeNull();
    expect(parseGroupContacts({ line: null })).toBeNull();
    fake.state.rpcs.console_emergency_lines = () => [line("l1", "Hat"), { line_id: "l2" }];
    expect((await fetchEmergencyLines("o1")).ok).toBe(false);
    fake.state.rpcs.org_save_emergency_line = () => ({ line_id: "l1", status: "deleted" });
    expect((await saveEmergencyLine("o1", { lineId: "l1", label: "Hat", phone: "+902165550123", teamId: null, isActive: true })).ok).toBe(false);
  });

  it("reads the open line of the scope from the error detail, and accepts numbers written for the eye", async () => {
    fake.state.rpcs.org_save_emergency_line = () => {
      throw taken("7/24 Nöbet hattı");
    };
    const refused = await saveEmergencyLine("o1", { lineId: null, label: "İkinci", phone: "+902165550199", teamId: null, isActive: true });
    expect(refused).toMatchObject({ ok: false, error: { code: "ORG_LINE_SCOPE_TAKEN" }, takenLabel: "7/24 Nöbet hattı" });
    expect(takenLabelOf(taken())).toBeNull();
    expect(takenLabelOf({ message: "ORG_LINE_SCOPE_TAKEN", details: "not json" })).toBeNull();
    expect(takenLabelOf({ message: "NOT_FOUND", details: JSON.stringify({ label: "x" }) })).toBeNull();
    expect(toE164("+90 216 555-01 23")).toBe("+902165550123");
    expect(toE164("0216 555 01 23")).toBeNull();
    expect(toE164("+90 216")).toBeNull();
  });
});

describe("settings: organization emergency line", () => {
  const card = async () => within(await waitFor(() => {
    const section = document.getElementById("settings-lines");
    if (!section?.querySelector("table")) throw new Error("the lines are not there yet");
    return section;
  }));

  it.each(["owner", "manager"] as const)("lists every line with its scope, groups and state, and lets a %s edit", async (role) => {
    await renderConsole("/console/settings", role);
    const section = await card();
    const row = within(section.getByRole("row", { name: /Kadıköy hemşire odası/ }));
    expect(row.getByText("+902165550140").className).toContain("pc-num");
    expect(row.getByText("Ekip: Kadıköy")).toBeTruthy();
    expect(row.getByText("12")).toBeTruthy();
    expect(row.getByText("Açık")).toBeTruthy();
    expect(within(section.getByRole("row", { name: /Eski santral/ })).getByText("Kapalı")).toBeTruthy();
    expect(within(section.getByRole("row", { name: /7\/24 Nöbet hattı/ })).getByText("Bütün gruplar")).toBeTruthy();
    expect(section.getByRole("button", { name: "Hat ekle" })).toBeTruthy();
    expect(section.getByRole("button", { name: "7/24 Nöbet hattı, düzenle" })).toBeTruthy();
    expect(section.getByText("Bir hastada hem ekip hattı hem genel hat geçerliyse ekip hattı gösterilir.")).toBeTruthy();
  });

  it("is read-only for a coordinator", async () => {
    await renderConsole("/console/settings", "coordinator");
    const section = await card();
    expect(section.getByText("7/24 Nöbet hattı")).toBeTruthy();
    expect(section.queryByRole("button", { name: "Hat ekle" })).toBeNull();
    expect(section.queryByRole("button", { name: /düzenle/ })).toBeNull();
  });

  it("invites to add the first line when there is none", async () => {
    fake.state.rpcs.console_emergency_lines = () => [];
    await renderConsole("/console/settings");
    expect(await screen.findByText("Henüz kurum hattı yok")).toBeTruthy();
    expect(screen.getByText("Ailelerin acil durumda arayacağı 7/24 numarayı girin.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hat ekle" })).toBeTruthy();
  });

  it("adds a line: checks the number, cleans it, never offers an archived team", async () => {
    fake.state.rpcs.org_save_emergency_line = () => ({ line_id: "l9", status: "created" });
    await renderConsole("/console/settings");
    fireEvent.click((await card()).getByRole("button", { name: "Hat ekle" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(within(dialog.getByLabelText("Kapsam")).getAllByRole("option").map((item) => item.textContent)).toEqual(["Bütün gruplar", "Ekip: Kadıköy", "Ekip: Gece ekibi"]);
    type("Etiket", "Gece santrali");
    type("Telefon", "0216 555 01 23");
    fireEvent.click(dialog.getByRole("button", { name: "Hattı kaydet" }));
    const phone = dialog.getByLabelText("Telefon");
    expect(dialog.getByText("Numarayı ülke koduyla girin, örneğin +90 216 555 01 23.")).toBeTruthy();
    expect(phone.getAttribute("aria-invalid")).toBe("true");
    expect(phone.getAttribute("aria-describedby")).toContain("line-phone-error");
    expect(document.activeElement).toBe(phone);
    expect(fake.callsOf("org_save_emergency_line")).toEqual([]);
    type("Telefon", "+90 216 555-01 23");
    fireEvent.change(dialog.getByLabelText("Kapsam"), { target: { value: "t2" } });
    fireEvent.click(dialog.getByRole("button", { name: "Hattı kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_save_emergency_line")).toEqual([{ p_org_id: "o1", p_line_id: null, p_label: "Gece santrali", p_phone: "+902165550123", p_team_id: "t2", p_is_active: true }]));
    expect(await screen.findByText("'Gece santrali' eklendi.")).toBeTruthy();
    await waitFor(() => expect(fake.callsOf("console_emergency_lines").length).toBe(2));
  });

  it("names the open line of the same scope, and says each other refusal in words", async () => {
    let answer: () => never = () => {
      throw taken("7/24 Nöbet hattı");
    };
    fake.state.rpcs.org_save_emergency_line = () => answer();
    await renderConsole("/console/settings");
    fireEvent.click((await card()).getByRole("button", { name: "Hat ekle" }));
    const dialog = within(screen.getByRole("dialog"));
    const save = () => fireEvent.click(dialog.getByRole("button", { name: "Hattı kaydet" }));
    type("Etiket", "İkinci hat");
    type("Telefon", "+902165550199");
    save();
    expect(await dialog.findByText("Bu kapsamda açık bir hat var: '7/24 Nöbet hattı'. Önce onu kapatın ya da düzenleyin.")).toBeTruthy();
    expect(dialog.getByLabelText("Kapsam").getAttribute("aria-invalid")).toBe("true");
    const messages: [string, string][] = [
      ["ORG_LINE_SCOPE_TAKEN", "Bu kapsamda açık bir hat var. Önce onu kapatın ya da düzenleyin."],
      ["INVALID_PHONE", "Numarayı ülke koduyla girin, örneğin +90 216 555 01 23."],
      ["ORG_LINE_LIMIT", "Kurum en çok 200 hat tutabilir. Yeni hat eklemek yerine kapalı bir hattı düzenleyip açın."],
      ["ORG_LINE_SCOPE_FIXED", "Bir hattın kapsamı sonradan değişmez. Başka kapsam için yeni bir hat ekleyin."],
      ["ORG_TEAM_ARCHIVED", "Bu ekip arşivde."],
      ["ORG_CONTRACT_INACTIVE", "Kurum sözleşmesi etkin değil. Kurum sahibi Premuri ile iletişime geçmeli."],
      ["NOT_FOUND", "Bu kayıt artık yok."],
      ["INVALID_INPUT", "Girilen"],
      ["NOT_ALLOWED", "yetki"],
    ];
    for (const [code, message] of messages) {
      answer = () => {
        throw new DbError(code, code === "NOT_ALLOWED" ? "42501" : "P0001");
      };
      type("Etiket", `Hat ${code}`);
      save();
      expect(await dialog.findByText(new RegExp(message.replace(/[.?+()]/g, "\\$&"))), code).toBeTruthy();
    }
  });

  it("asks before closing a line, with the number of patient groups it leaves", async () => {
    fake.state.rpcs.org_save_emergency_line = () => ({ line_id: "l1", status: "closed" });
    await renderConsole("/console/settings");
    fireEvent.click((await card()).getByRole("button", { name: "7/24 Nöbet hattı, düzenle" }));
    const dialog = within(screen.getByRole("dialog"));
    expect((dialog.getByLabelText("Kapsam") as HTMLSelectElement).disabled).toBe(true);
    fireEvent.click(dialog.getByRole("switch", { name: "Hat açık" }));
    fireEvent.click(dialog.getByRole("button", { name: "Hattı kaydet" }));
    expect(await dialog.findByText("'7/24 Nöbet hattı' kapatılsın mı?")).toBeTruthy();
    expect(dialog.getByText("Hat, 214 hasta grubunda ailelerin telefonundan hemen kalkar. İstediğinizde yeniden açabilirsiniz.")).toBeTruthy();
    expect(fake.callsOf("org_save_emergency_line")).toEqual([]);
    fireEvent.click(dialog.getByRole("button", { name: "Hattı kapat" }));
    await waitFor(() => expect(fake.callsOf("org_save_emergency_line")).toEqual([{ p_org_id: "o1", p_line_id: "l1", p_label: "7/24 Nöbet hattı", p_phone: "+902165550123", p_team_id: null, p_is_active: false }]));
    expect(await screen.findByText("'7/24 Nöbet hattı' kapatıldı.")).toBeTruthy();
  });

  it("cannot open the line of an archived team again", async () => {
    fake.state.rpcs.console_emergency_lines = () => [line("l4", "Eski ekip hattı", { team_id: "t3", is_active: false, group_count: 0 })];
    await renderConsole("/console/settings");
    fireEvent.click((await card()).getByRole("button", { name: "Eski ekip hattı, düzenle" }));
    const dialog = within(screen.getByRole("dialog"));
    expect((dialog.getByRole("switch", { name: "Hat açık" }) as HTMLButtonElement).disabled).toBe(true);
    expect(dialog.getByText("Ekip arşivde olduğu için bu hat açılamaz.")).toBeTruthy();
  });
});

describe("patient page: organization emergency line card", () => {
  const PAGE = "/console/patients/g-1";
  const title = () => screen.findByRole("heading", { name: "Kurum acil hattı" });

  it.each(["owner", "manager", "coordinator"] as const)("comes closed and reads only when the button is pressed (%s)", async (role) => {
    await renderConsole(PAGE, role);
    await title();
    expect(screen.getByText("Bu hasta grubunun gördüğü kurum acil hattını görmek için açın. Ailenin acil kişileri panelde görünmez. Her açış denetim kaydına yazılır.")).toBeTruthy();
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(fake.callsOf("console_group_contacts")).toEqual([]);
    expect(screen.queryByText("Emre Demir")).toBeNull();

    click("Kurum acil hattını göster");
    expect(await screen.findByText("Emre Demir")).toBeTruthy();
    expect(fake.callsOf("console_group_contacts")).toEqual([{ p_group_id: "g-1" }]);
    expect(within(screen.getByText("7/24 Nöbet hattı").closest("ul") as HTMLElement).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["7/24 Nöbet hattı+902165550123Kurum hattı"]);
    const added = within(screen.getByRole("list", { name: "Kurumun eklediği kişiler" })).getAllByRole("listitem");
    expect(added.map((item) => item.textContent)).toEqual(["Emre DemirOğlu · +905325550101Uygulamaya bağlı", "Sevgi Yılmaz+905325550102Bağlı değil"]);
    expect(screen.getByText("Ailenin acil kişileri panelde görünmez.")).toBeTruthy();
    expect(screen.getByText("Bu kartı açmanız denetim kaydına yazıldı.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /\+90/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Kurum acil hattını göster" })).toBeNull();
    window.dispatchEvent(new Event("focus"));
    expect(fake.callsOf("console_group_contacts").length).toBe(1);
  });

  it("starts closed again on a new page, and reads once more only on a new press", async () => {
    const first = await renderConsole(PAGE);
    await title();
    click("Kurum acil hattını göster");
    await screen.findByText("Emre Demir");
    first.unmount();
    await renderConsole(PAGE);
    await title();
    expect(screen.queryByText("Emre Demir")).toBeNull();
    expect(fake.callsOf("console_group_contacts").length).toBe(1);
  });

  it("shows the line and one neutral sentence when the list is empty, with no word about what the family defined", async () => {
    fake.state.rpcs.console_group_contacts = () => ({ line: CONTACTS.line, contacts: [] });
    await renderConsole(PAGE);
    const card = (await title()).closest("section") as HTMLElement;
    click("Kurum acil hattını göster");
    expect(await within(card).findByText("Kurum hattı")).toBeTruthy();
    expect(within(card).getByText("Ailenin acil kişileri panelde görünmez.")).toBeTruthy();
    expect(within(card).queryByText("Kurumun eklediği kişiler")).toBeNull();
    expect(within(card).getAllByRole("listitem").length).toBe(1);
    expect(card.textContent).not.toMatch(/tanımlamadı|tanımladığı|aile yönetir|henüz/i);
    expect(card.textContent?.match(/aile/gi)?.length).toBe(1);
  });

  it("says that no line is defined when the group sees none", async () => {
    fake.state.rpcs.console_group_contacts = () => ({ line: null, contacts: [] });
    await renderConsole(PAGE);
    const card = (await title()).closest("section") as HTMLElement;
    click("Kurum acil hattını göster");
    expect(await within(card).findByText("Bu hasta grubu için tanımlı bir kurum acil hattı yok.")).toBeTruthy();
    expect(within(card).queryByRole("listitem")).toBeNull();
    expect(within(card).getByText("Ailenin acil kişileri panelde görünmez.")).toBeTruthy();
  });

  it("explains the missing consent in its own state, without a button", async () => {
    fake.state.rpcs.console_group_contacts = () => {
      throw new DbError("ORG_CONSENT_REQUIRED");
    };
    await renderConsole(PAGE);
    await title();
    click("Kurum acil hattını göster");
    expect(await screen.findByText("Kurum acil hattı rıza gelince görünür")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kurum acil hattını göster" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yeniden dene" })).toBeNull();
  });

  it("draws the locked card and asks nothing while the consent is pending", async () => {
    fake.state.tables.org_patients = [patientRow("1", "Ayten Demir", { status: "pending_consent" })];
    fake.state.tables.org_group_consents = [consentRow("1", { status: "pending", granted_at: null })];
    await renderConsole(PAGE);
    await title();
    expect(screen.getByText("Kurum acil hattı rıza gelince görünür")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kurum acil hattını göster" })).toBeNull();
    expect(fake.callsOf("console_group_contacts")).toEqual([]);
  });

  it("shows another failure with a way to try again, which is one more read", async () => {
    let isDown = true;
    fake.state.rpcs.console_group_contacts = () => {
      if (isDown) throw new DbError("NOT_FOUND");
      return CONTACTS;
    };
    await renderConsole(PAGE);
    await title();
    click("Kurum acil hattını göster");
    expect(await screen.findByText("Bu kayıt artık yok. Sayfayı yenileyip listeyi kontrol edin.")).toBeTruthy();
    isDown = false;
    click("Yeniden dene");
    expect(await screen.findByText("Sevgi Yılmaz")).toBeTruthy();
    expect(fake.callsOf("console_group_contacts").length).toBe(2);
  });
});
