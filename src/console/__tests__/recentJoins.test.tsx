import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow, minutesAgo } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");

/* 20270110000028: org_staff_recent_joins, seen in the approval dialog. */
const join = (id: string, over: Record<string, unknown> = {}) => ({ seat_id: `seat-${id}`, group_id: "g-1", patient_name: "Hatice Yıldırım", person_name: `Kişi ${id}`, role: "viewer", joined_at: minutesAgo(30), invited_by_this_person: false, can_remove: false, ...over });
const wait = { member_id: "m-selin", member_name: "Selin Akın", role: "caregiver", state: "confirm_wait", enrolled_at: minutesAgo(5), client_seen_at: minutesAgo(5), reset_at: minutesAgo(20), confirmed_at: null, confirmed_by_name: null, can_confirm: true };
let joins: unknown = [];
let steps: Record<string, unknown>[] = [];

beforeEach(() => {
  fake = createFake();
  joins = [];
  steps = [wait];
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.org_family_seats = () => [];
  fake.state.rpcs.org_staff_directory = () => [];
  fake.state.rpcs.org_staff_step_status = () => steps;
  fake.state.rpcs.org_staff_recent_joins = () => joins;
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("me", "owner")];
});
afterEach(cleanup);

const open = async (role: "owner" | "manager" | "coordinator" = "coordinator") => {
  await renderConsole("/console", role);
  fireEvent.click(await screen.findByRole("button", { name: "Telefonu onayla: Selin Akın" }));
  return within(screen.getByRole("dialog"));
};
const list = async () => within(await screen.findByRole("list", { name: "Hasta gruplarına son katılanlar" }));

describe("who joined lately, before the approval", () => {
  it("names each person, the patient and who invited them; unknown is not no", async () => {
    joins = [join("1", { invited_by_this_person: true }), join("2"), join("3", { invited_by_this_person: null }), join("4", { person_name: null, patient_name: null, role: "patient" })];
    const dialog = await open();
    const items = (await list()).getAllByRole("listitem").map((item) => item.textContent ?? "");
    expect(items).toHaveLength(4);
    expect(items[0]).toMatch(/Kişi 1.*İzleyici.*Hatice Yıldırım.*Selin Akın davet etti/);
    expect(items[1]).toMatch(/Başka biri davet etti/);
    expect(items[2]).toMatch(/Kimin davet ettiği bilinmiyor/);
    expect(items[2]).not.toMatch(/Başka biri/);
    expect(items[3]).toMatch(/Adı görünmeyen kişi.*Adı görünmeyen hasta/);
    expect(items.join()).not.toMatch(/null|undefined/);
    expect(dialog.getByText(/Katılıp ayrılmış kişiler.*görünmez/)).toBeTruthy();
    expect(dialog.getByText(/Kurum sahibi ya da yönetici gruptan çıkarabilir/)).toBeTruthy();
    expect(dialog.getByText(/sorun olmadığı anlamına gelmez/)).toBeTruthy();
    expect(dialog.queryByRole("button", { name: /^Kaldır/ })).toBeNull();
    expect(fake.callsOf("org_staff_recent_joins")).toEqual([{ p_member_id: "m-selin" }]);
    expect(fake.callsOf("org_family_seats")).toEqual([]);
    const heading = dialog.getByRole("heading", { name: "Hasta gruplarına son katılanlar" });
    expect(heading.compareDocumentPosition(dialog.getByRole("checkbox")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dialog.getAllByRole("status").some((node) => node.textContent === "4 kişi son günlerde katılmış")).toBe(true);
  });

  it("says that nobody joined only when the server says so, and what that does not cover", async () => {
    const dialog = await open();
    expect(await dialog.findByText(/^Bu sürede aile tarafından katılan ve hâlâ grupta olan kimse yok/)).toBeTruthy();
    expect(dialog.getByText(/Katılıp ayrılmış kişiler.*görünmez/)).toBeTruthy();
    expect(dialog.queryByText(/yönetici gruptan çıkarabilir/)).toBeNull();
    expect(dialog.queryByText(/sorun olmadığı anlamına gelmez/)).toBeNull();
  });

  it.each([["a failed read", () => { throw new DbError("down", "08006"); }], ["a row it cannot read", () => [join("1"), { seat_id: "seat-2" }]], ["no such function", undefined]] as const)("does not take %s for nobody; a retry brings the list", async (_name, answer) => {
    if (answer) fake.state.rpcs.org_staff_recent_joins = answer;
    else delete fake.state.rpcs.org_staff_recent_joins;
    const dialog = await open();
    expect(await dialog.findByText(/Bu, kimse katılmadı demek değildir/)).toBeTruthy();
    expect(dialog.queryByText(/kimse yok/)).toBeNull();
    fake.state.rpcs.org_staff_recent_joins = () => [join("7")];
    fireEvent.click(dialog.getByRole("button", { name: "Yeniden dene" }));
    expect((await list()).getByText("Kişi 7")).toBeTruthy();
    expect(dialog.queryByText(/kimse katılmadı/)).toBeNull();
  });

  it("closes the approval when it is no longer pending, and refreshes the waiting list", async () => {
    fake.state.rpcs.org_staff_recent_joins = () => {
      steps = [{ ...wait, state: "enrolled", can_confirm: false }];
      throw new DbError("ORG_STEP_NOT_PENDING");
    };
    const dialog = await open();
    expect(await dialog.findByText(/artık onay beklemiyor/)).toBeTruthy();
    expect(dialog.queryByRole("checkbox")).toBeNull();
    expect(dialog.queryByRole("button", { name: "Telefonu onayla" })).toBeNull();
    await waitFor(() => expect(screen.queryByText(/telefon onayı bekliyor$/)).toBeNull());
    click("Kapat");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("removing someone from that list", () => {
  const remove = "Gruptan çıkar: Kişi 1, Hatice Yıldırım";

  it("asks first, naming the person and the patient, then shows the list without them", async () => {
    joins = [join("1", { can_remove: true }), join("2"), join("3", { can_remove: undefined })];
    fake.state.rpcs.org_remove_group_person = () => {
      joins = [join("2")];
      return null;
    };
    const dialog = await open("manager");
    fireEvent.click(await dialog.findByRole("button", { name: remove }));
    expect(dialog.getAllByRole("button", { name: /^Gruptan çıkar/ })).toHaveLength(1);
    expect(dialog.queryByText(/yönetici gruptan çıkarabilir/)).toBeNull();
    expect(fake.callsOf("org_remove_group_person")).toEqual([]);
    const second = within(screen.getByRole("dialog", { name: "Kişi 1, Hatice Yıldırım grubundan çıkarılsın mı?" }));
    expect(second.getByText(/^Girdiği bakım kayıtları grupta kalır.*Açık görevleri.*nöbet günleri silinir.*bağlantılar çalışmaz/)).toBeTruthy();
    fireEvent.click(second.getByRole("button", { name: "Gruptan çıkar" }));
    expect(await dialog.findByText("Kişi 1, Hatice Yıldırım grubundan çıkarıldı.")).toBeTruthy();
    expect(dialog.queryByText("Kişi 1")).toBeNull();
    expect(dialog.getByText("Kişi 2")).toBeTruthy();
    expect(fake.callsOf("org_remove_group_person")).toEqual([{ p_seat_id: "seat-1" }]);
    await waitFor(() => expect(document.activeElement).toBe(dialog.getByRole("heading", { name: "Hasta gruplarına son katılanlar" })));
  });

  it("is never offered to a coordinator", async () => {
    joins = [join("1", { can_remove: true })];
    const dialog = await open("coordinator");
    expect(await dialog.findByText(/yönetici gruptan çıkarabilir/)).toBeTruthy();
    expect(dialog.queryByRole("button", { name: remove })).toBeNull();
  });

  it("explains a protected person and keeps them on the list", async () => {
    joins = [join("1", { can_remove: true })];
    fake.state.rpcs.org_remove_group_person = () => { throw new DbError("ORG_PERSON_PROTECTED"); };
    const dialog = await open("owner");
    fireEvent.click(await dialog.findByRole("button", { name: remove }));
    click("Gruptan çıkar");
    expect(await screen.findByText(/hastanın kendisi, grubu kuran kişi ya da rızası istenen/)).toBeTruthy();
    expect(dialog.getByText("Kişi 1")).toBeTruthy();
  });

  it("keeps the question open when the server stays busy, and works on the next press", async () => {
    joins = [join("1", { can_remove: true })];
    fake.state.rpcs.org_remove_group_person = () => { throw new DbError("ORG_BUSY"); };
    const dialog = await open("owner");
    fireEvent.click(await dialog.findByRole("button", { name: remove }));
    click("Gruptan çıkar");
    const second = within(screen.getByRole("dialog", { name: /grubundan çıkarılsın mı/ }));
    expect(await second.findByText(/Başka bir işlem sürüyor.*Birkaç saniye sonra yeniden deneyin/)).toBeTruthy();
    expect(fake.callsOf("org_remove_group_person")).toHaveLength(2);
    fake.state.rpcs.org_remove_group_person = () => null;
    fireEvent.click(second.getByRole("button", { name: "Gruptan çıkar" }));
    expect(await dialog.findByText("Kişi 1, Hatice Yıldırım grubundan çıkarıldı.")).toBeTruthy();
  });

  it("cannot be confirmed before the list has answered", async () => {
    fake.state.rpcs.org_staff_recent_joins = () => new Promise(() => undefined);
    const dialog = await open();
    expect(dialog.getByRole("button", { name: "Telefonu onayla" })).toHaveProperty("disabled", true);
  });
});
