import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow, minutesAgo } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");

/* 20270110000028: org_staff_step_status, org_confirm_staff_step. */
const step = (id: string, state: string, over: Record<string, unknown> = {}) => ({ member_id: `m-${id}`, member_name: { selin: "Selin Akın", burak: "Burak Tekin", deniz: "Deniz Kaya", me: "Ayşe Er" }[id] ?? null, role: "caregiver", state, enrolled_at: null, client_seen_at: minutesAgo(10), reset_at: null, confirmed_at: null, confirmed_by_name: null, can_confirm: false, ...over });
const waiting = (id = "selin", over: Record<string, unknown> = {}) => step(id, "confirm_wait", { enrolled_at: minutesAgo(5), reset_at: minutesAgo(20), can_confirm: true, ...over });
let rows: Record<string, unknown>[] = [];
const PANEL = /telefon onayı bekliyor$/;
const panel = async () => within(await screen.findByRole("region", { name: PANEL }));

beforeEach(() => {
  fake = createFake();
  rows = [waiting()];
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.org_family_seats = () => [];
  fake.state.rpcs.org_staff_step_status = () => rows;
  fake.state.rpcs.org_staff_recent_joins = () => [];
  fake.state.rpcs.org_staff_directory = () => [{ member_id: "m-selin", full_name: "Selin Akın" }, { member_id: "m-burak", full_name: "Burak Tekin" }];
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("me", "owner")];
  fake.state.tables.member_profiles = [{ id: "u-selin", full_name: "Selin Akın" }, { id: "u-burak", full_name: "Burak Tekin" }, { id: "u-me", full_name: "Ayşe Er" }];
});
afterEach(cleanup);

describe("carers waiting for a confirmation", () => {
  it.each([["/console", "coordinator"], ["/console?view=consent", "manager"], ["/console/staff", "owner"]] as const)("stand on top of %s", async (path, role) => {
    await renderConsole(path, role);
    const box = await panel();
    expect(box.getByText("Selin Akın")).toBeTruthy();
    expect(box.getByText(/kapısında bekliyor olabilir/)).toBeTruthy();
    expect(screen.getAllByRole("status").some((node) => node.textContent === "1 kişi telefon onayı bekliyor")).toBe(true);
  });

  it("are confirmed one by one, after being told to talk to the person", async () => {
    rows = [waiting(), waiting("burak")];
    fake.state.rpcs.org_confirm_staff_step = ({ p_member_id }) => {
      rows = rows.map((row) => (row.member_id === p_member_id ? step("selin", "enrolled", { enrolled_at: minutesAgo(5) }) : row));
      return null;
    };
    await renderConsole("/console", "coordinator");
    const box = await panel();
    expect(box.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Telefonu onayla: Selin Akın", "Telefonu onayla: Burak Tekin"]);
    click("Telefonu onayla: Selin Akın");
    const dialog = within(screen.getByRole("dialog", { name: "Selin Akın için telefon onaylansın mı?" }));
    const check = dialog.getByText(/^Selin Akın adlı kişiyi kurumunuzda kayıtlı numarasından siz arayın ya da yüz yüze görün/);
    const button = dialog.getByRole("button", { name: "Telefonu onayla" });
    expect(check.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dialog.getByText(/^Kodu kendisi sıfırlamadıysa onaylamayın ve Premuri destek/)).toBeTruthy();
    const spoken = dialog.getByRole<HTMLInputElement>("checkbox", { name: /^Bu kişiyi bilinen numarasından aradım ya da yüz yüze gördüm/ });
    expect([spoken.checked, spoken.required]).toEqual([false, true]);
    /* The answer to "who joined lately" comes first. */
    await waitFor(() => expect(button).toHaveProperty("disabled", false));
    fireEvent.click(button);
    expect(spoken.getAttribute("aria-invalid")).toBe("true");
    const described = (spoken.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent).join(" ");
    expect(described).toMatch(/Onaylamak için önce kişiyle konuşun.*Mesajda yazan.*Premuri destek/);
    await waitFor(() => expect(document.activeElement).toBe(spoken));
    expect(fake.callsOf("org_confirm_staff_step")).toEqual([]);
    fireEvent.click(spoken);
    expect(spoken.getAttribute("aria-invalid")).toBeNull();
    fireEvent.click(button);
    expect(await screen.findByText(/^Selin Akın onaylandı/)).toBeTruthy();
    expect(fake.callsOf("org_confirm_staff_step")).toEqual([{ p_member_id: "m-selin" }]);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Telefonu onayla: Selin Akın" })).toBeNull());
    expect(screen.getByRole("button", { name: "Telefonu onayla: Burak Tekin" })).toBeTruthy();
  });

  it("have no button where the server does not allow it", async () => {
    rows = [waiting("me", { role: "coordinator", can_confirm: false })];
    await renderConsole("/console", "coordinator");
    const box = await panel();
    expect(box.queryByRole("button")).toBeNull();
    expect(box.getByText(/^Kendi telefonunuzu onaylayamazsınız/)).toBeTruthy();
  });

  it.each([["ORG_STEP_NOT_PENDING", /artık onay beklemiyor/], ["ORG_STEP_NOT_ENROLLED", /henüz kurmadı/], ["ORG_STEP_SELF_CONFIRM", /Kendi telefonunuzu onaylayamazsınız/]])("explain %s and show the new state behind it", async (code, message) => {
    fake.state.rpcs.org_confirm_staff_step = () => {
      rows = [step("selin", "enrolled")];
      throw new DbError(code);
    };
    await renderConsole("/console");
    (await panel()).getByRole("button").click();
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("checkbox"));
    fireEvent.click(dialog.getByRole("button", { name: "Telefonu onayla" }));
    expect(await within(screen.getByRole("dialog")).findByText(message)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("region", { name: PANEL })).toBeNull());
    expect(within(screen.getByRole("dialog")).getByText(message)).toBeTruthy();
  });

  it("name those who have not set up the new code yet, without a button", async () => {
    rows = [step("burak", "reset_pending", { reset_at: minutesAgo(3) })];
    await renderConsole("/console");
    expect(await screen.findByText(/^Yeni kodunu henüz kurmadı: Burak Tekin\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Telefonu onayla/ })).toBeNull();
  });
});

describe("the acknowledgement", () => {
  it("is asked again for the next person", async () => {
    rows = [waiting(), waiting("burak")];
    await renderConsole("/console");
    await panel();
    click("Telefonu onayla: Selin Akın");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("checkbox"));
    click("Vazgeç");
    click("Telefonu onayla: Burak Tekin");
    expect(within(screen.getByRole("dialog")).getByRole<HTMLInputElement>("checkbox").checked).toBe(false);
  });
});

describe("the security code in the staff pages", () => {
  it("shows every state in words", async () => {
    rows = [step("selin", "enrolled"), step("burak", "not_enrolled", { client_seen_at: null }), step("me", "not_enrolled", { role: "owner" })];
    await renderConsole("/console/staff");
    expect(await screen.findByRole("columnheader", { name: "Güvenlik kodu" })).toBeTruthy();
    const row = (name: string) => within(screen.getByRole("rowheader", { name: new RegExp(name) }).closest("tr") as HTMLElement);
    expect(row("Selin Akın").getByText("Kuruldu")).toBeTruthy();
    expect(row("Burak Tekin").getByText("Uygulama eski")).toBeTruthy();
    expect(row("Ayşe Er").queryByText("Kurulmadı")).toBeNull();
  });

  it("shows who is still missing as soon as the step is required, before anybody has a code", async () => {
    rows = [step("selin", "not_enrolled", { is_required: true }), step("burak", "not_enrolled", { is_required: true, client_seen_at: null })];
    await renderConsole("/console/staff");
    expect(await screen.findByRole("columnheader", { name: "Güvenlik kodu" })).toBeTruthy();
    expect(screen.getByText("Kurulmadı")).toBeTruthy();
    expect(screen.getByText("Uygulama eski")).toBeTruthy();
    expect(screen.queryByRole("region", { name: PANEL })).toBeNull();
    cleanup();
    await renderConsole("/console/staff/m-selin");
    expect(within(await screen.findByRole("region", { name: "Güvenlik kodu" })).getByText(/henüz kurmadı/)).toBeTruthy();
  });

  it("offers the confirmation on the person's page", async () => {
    await renderConsole("/console/staff/m-selin", "manager");
    const card = within(await screen.findByRole("region", { name: "Güvenlik kodu" }));
    expect(card.getByText("Onay bekliyor")).toBeTruthy();
    fireEvent.click(card.getByRole("button", { name: "Telefonu onayla" }));
    expect(screen.getByRole("dialog", { name: "Selin Akın için telefon onaylansın mı?" })).toBeTruthy();
  });
});

describe("a console role for someone who is waiting", () => {
  it.each([["ORG_STEP_HOLD_OPEN", /Önce telefonunu onaylayın/], ["ORG_STEP_RESET_RECENT", /Yaklaşık bir saat sonra yeniden deneyin/]])("is refused with what to do next: %s", async (code, message) => {
    fake.state.rpcs.org_set_member_role = () => {
      throw new DbError(code);
    };
    await renderConsole("/console/staff/m-selin");
    await screen.findByText("Kurumdaki rolü");
    type("Rol", "coordinator");
    click("Rolü kaydet");
    expect(await screen.findByText(message)).toBeTruthy();
  });
});

describe("as long as the step is not in use", () => {
  const settle = async (count: number) => {
    await screen.findByRole("link", { name: "Selin Akın" });
    await waitFor(() => expect(fake.callsOf("org_staff_step_status").length).toBeGreaterThanOrEqual(count));
    await waitFor(() => expect(screen.queryByText("Güvenlik kodu")).toBeNull());
  };
  it("the console looks as before: switches off, or no such function on the server", async () => {
    /* Without the column (older server) and with it answering false. */
    for (const [i, over] of [{}, { is_required: false }].entries()) {
      rows = [step("selin", "not_enrolled", over), step("burak", "not_enrolled", { client_seen_at: null, ...over })];
      await renderConsole("/console/staff");
      await settle(i + 1);
      expect(screen.queryByText(/Kurulmadı|Uygulama eski|onayı bekl/)).toBeNull();
      cleanup();
    }
    delete fake.state.rpcs.org_staff_step_status;
    await renderConsole("/console/staff");
    await settle(3);
    expect(screen.queryByText(/okunamadı|onayı bekl/)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("but a failed read is not taken for nobody waiting", async () => {
    fake.state.rpcs.org_staff_step_status = () => {
      throw new DbError("down", "08006");
    };
    await renderConsole("/console");
    expect(await screen.findByText(/^Telefon onayı bekleyen biri olup olmadığı okunamadı/)).toBeTruthy();
  });

  it("says so on the person's page as well, and reads again on request (E85)", async () => {
    fake.state.rpcs.org_staff_step_status = () => {
      throw new DbError("down", "08006");
    };
    await renderConsole("/console/staff/m-selin");
    const card = within(await screen.findByRole("region", { name: "Güvenlik kodu" }));
    expect(card.getByText("Bu kişinin güvenlik kodu durumu okunamadı.")).toBeTruthy();
    fake.state.rpcs.org_staff_step_status = () => rows;
    fireEvent.click(card.getByRole("button", { name: "Yeniden dene" }));
    expect(await within(await screen.findByRole("region", { name: "Güvenlik kodu" })).findByText("Onay bekliyor")).toBeTruthy();
  });
});
