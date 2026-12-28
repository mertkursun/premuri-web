import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, linkRow, memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");

const PAGE = "/console/schedule";
const shiftRow = (id: string, day: string, over: Record<string, unknown> = {}) => ({ id, org_id: "o1", group_id: "g-1", caregiver_user_id: "u-selin", starts_at: `${day}T06:00:00.000Z`, ends_at: `${day}T10:00:00.000Z`, status: "scheduled", note: null, ...over });
const visitRow = (shiftId: string, over: Record<string, unknown> = {}) => ({ id: `v-${shiftId}`, org_id: "o1", group_id: "g-1", caregiver_user_id: "u-selin", caregiver_name_snapshot: "Selin Akın", shift_id: shiftId, check_in_at: "2026-12-21T06:01:00.000Z", check_out_at: "2026-12-21T10:02:00.000Z", status: "completed", is_offline: false, is_corrected: true, ...over });

/** Wednesday 23 December 2026, 11:00 in Istanbul. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T08:00:00Z") });
  clearFlash();
  fake = createFake();
  const { tables, rpcs } = fake.state;
  rpcs.console_group_overview_page = () => [];
  tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("me", "owner")];
  tables.member_profiles = [{ id: "u-selin", full_name: "Selin Akın" }, { id: "u-burak", full_name: "Burak Tekin" }];
  tables.org_patients = [patientRow("1", "Hatice Yıldırım"), patientRow("2", "Nermin Çelik"), patientRow("3", "Ali Rıza Şen", { status: "pending_consent" })];
  tables.org_group_consents = [consentRow("1"), consentRow("2")];
  tables.care_group_members = [linkRow("1", "selin"), linkRow("2", "selin"), linkRow("2", "burak")];
  tables.org_shifts = [shiftRow("s1", "2026-12-21"), shiftRow("s2", "2026-12-23"), shiftRow("s3", "2026-12-24")];
  tables.org_visits = [visitRow("s1")];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const block = (name: RegExp) => screen.findByRole("button", { name });
const cellOf = (element: HTMLElement) => element.closest<HTMLElement>("td[data-row]")?.dataset;

describe("schedule grid", () => {
  it("shows the week in the organization's time with the state in words, and no way to add without consent", async () => {
    await renderConsole(PAGE);
    expect(await block(/^Selin Akın, 09:00–13:00, Tamamlandı, Düzeltildi$/)).toBeTruthy();
    expect(await block(/Giriş yok$/)).toBeTruthy();
    expect(await block(/Planlandı$/)).toBeTruthy();
    expect(screen.getByText("Rıza gelmeden vardiya yazılamaz")).toBeTruthy();
    expect(screen.getByText("Saatler İstanbul saatiyle (UTC+3)")).toBeTruthy();
    expect(screen.getByText("21–27 Aralık 2026")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^22 Aralık Salı için vardiya ekle/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /vardiya ekle, Ali Rıza Şen$/ })).toBeNull();
    expect(screen.getByRole("columnheader", { name: /Çar 23|23 Çar/ }).getAttribute("aria-current")).toBe("date");
  });

  it("turns to caregivers with their hours, and to another week", async () => {
    await renderConsole(PAGE);
    await block(/Planlandı$/);
    click("Bakıcı × gün");
    expect(window.location.search).toBe("?view=carer");
    expect(await screen.findByText(/^Bu hafta 12 sa/)).toBeTruthy();
    expect(await block(/^Hatice Yıldırım, 09:00–13:00, Planlandı$/)).toBeTruthy();
    click("Sonraki hafta");
    expect(await screen.findByText("28 Aralık 2026 – 3 Ocak 2027")).toBeTruthy();
    expect(window.location.search).toBe("?week=2026-12-28&view=carer");
  });

  it("has one tab stop, travels with the arrows", async () => {
    await renderConsole(PAGE);
    const first = await block(/Tamamlandı/);
    expect(document.querySelectorAll('.pc-week [data-grid-item][tabindex="0"]')).toHaveLength(1);
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/Giriş yok$/);
    expect(document.activeElement?.getAttribute("tabindex")).toBe("0");
  });

  it("shows a failed read with a retry", async () => {
    fake.state.failing.add("org_shifts");
    await renderConsole(PAGE);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("shift form", () => {
  it("adds a shift with the group's own caregivers, in organization time", async () => {
    await renderConsole(PAGE);
    fireEvent.click(await screen.findByRole("button", { name: /^25 Aralık Cuma için vardiya ekle, Hatice Yıldırım$/ }));
    const carer = screen.getByLabelText<HTMLSelectElement>("Bakıcı");
    expect([...carer.options].map((option) => option.text)).toEqual(["Bakıcı seçin", "Selin Akın"]);
    click("Vardiyayı kaydet");
    expect(screen.getByText("Bu alan gerekli.")).toBeTruthy();
    expect(fake.state.writes).toEqual([]);
    type("Bakıcı", "u-selin");
    type("Başlangıç", "22:00");
    type("Bitiş", "06:00");
    expect(screen.getByText(/^Süre: 8 sa.* · Bitiş ertesi gün$/)).toBeTruthy();
    click("Vardiyayı kaydet");
    await waitFor(() => expect(fake.state.writes).toHaveLength(1));
    expect(fake.state.writes[0]).toMatchObject({ table: "org_shifts", kind: "insert", values: { org_id: "o1", group_id: "g-1", caregiver_user_id: "u-selin", starts_at: "2026-12-25T19:00:00.000Z", ends_at: "2026-12-26T03:00:00.000Z", note: null } });
    expect(await screen.findByText("Vardiya eklendi: Selin Akın, 25 Aralık Cuma, 22:00–06:00")).toBeTruthy();
  });

  it.each(["P0001", "23P01"])("names the clashing shift when the server refuses with %s", async (code) => {
    fake.state.onWrite = () => {
      throw new DbError(code === "P0001" ? "ORG_SHIFT_OVERLAP" : "conflicting key value violates exclusion constraint", code);
    };
    await renderConsole(PAGE);
    fireEvent.click(await screen.findByRole("button", { name: /^24 Aralık Perşembe için vardiya ekle, Nermin Çelik$/ }));
    type("Bakıcı", "u-selin");
    click("Vardiyayı kaydet");
    expect(await screen.findByText(/Selin Akın bu saatte başka bir vardiyada: Hatice Yıldırım, 09:00–13:00\. Saati değiştirin/)).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Vardiya ekle" })).toBeTruthy();
  });

  it("edits, and cancels only after a confirmation", async () => {
    await renderConsole(PAGE);
    fireEvent.click(await block(/Planlandı$/));
    type("Bitiş", "14:00");
    click("Vardiyayı kaydet");
    await waitFor(() => expect(fake.state.writes[0]).toMatchObject({ kind: "update", ids: ["s3"], values: { ends_at: "2026-12-24T11:00:00.000Z" } }));
    fireEvent.click(await block(/09:00–14:00, Planlandı$/));
    click("Vardiyayı iptal et");
    expect(fake.state.writes).toHaveLength(1);
    click("Vardiyayı iptal et");
    await waitFor(() => expect(fake.state.writes[1]).toMatchObject({ kind: "update", ids: ["s3"], values: { status: "cancelled" } }));
    /* The guard refuses a cancellation that touches any other column (ORG_SHIFT_CANCEL_ONLY). */
    expect(fake.state.writes[1]?.values).toEqual({ status: "cancelled" });
    await waitFor(() => expect(screen.queryByRole("button", { name: /Planlandı$/ })).toBeNull());
  });

  it("says so when row security hides the row", async () => {
    fake.state.onWrite = () => false;
    await renderConsole(PAGE);
    fireEvent.click(await block(/Planlandı$/));
    click("Vardiyayı kaydet");
    expect(await screen.findByText(/Bu kayıt artık yok/)).toBeTruthy();
  });

  it("opens for the patient it was asked for", async () => {
    await renderConsole(`${PAGE}?new=g-2`);
    const dialog = await screen.findByRole("dialog", { name: "Vardiya ekle" });
    expect(within(dialog).getByLabelText<HTMLSelectElement>("Hasta").value).toBe("g-2");
    click("Vazgeç");
    expect(window.location.search).toBe("");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("moving with the keyboard", () => {
  const lift = async () => {
    await renderConsole(PAGE);
    const target = await block(/Planlandı$/);
    target.focus();
    fireEvent.keyDown(target, { key: "m" });
    return target;
  };

  it("moves with M, arrows and Enter, reads the target aloud and offers undo", async () => {
    const lifted = await lift();
    fireEvent.keyDown(lifted, { key: "ArrowRight" });
    expect(screen.getByText("25 Aralık Cuma, Hatice Yıldırım satırı. Enter ile bırakın.")).toBeTruthy();
    fireEvent.keyDown(lifted, { key: "Enter" });
    await waitFor(() => expect(fake.state.writes[0]).toMatchObject({ kind: "update", ids: ["s3"], values: { group_id: "g-1", starts_at: "2026-12-25T06:00:00.000Z", ends_at: "2026-12-25T10:00:00.000Z" } }));
    await waitFor(async () => expect(cellOf(await block(/Planlandı$/))?.day).toBe("2026-12-25"));
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/Planlandı$/);
    fireEvent.click(await screen.findByRole("button", { name: "Geri al" }));
    await waitFor(() => expect(fake.state.writes[1]?.values).toMatchObject({ starts_at: "2026-12-24T06:00:00.000Z" }));
  });

  it("refuses past days and rows without consent, and Escape changes nothing", async () => {
    const lifted = await lift();
    fireEvent.keyDown(lifted, { key: "ArrowLeft" });
    fireEvent.keyDown(lifted, { key: "ArrowLeft" });
    expect(screen.getByText("Geçmiş güne taşınamaz")).toBeTruthy();
    fireEvent.keyDown(lifted, { key: "Enter" });
    expect(screen.getByText("Geçmiş güne taşınamaz")).toBeTruthy();
    fireEvent.keyDown(lifted, { key: "Escape" });
    expect(screen.queryByText("Geçmiş güne taşınamaz")).toBeNull();
    expect(fake.state.writes).toEqual([]);
  });

  it("puts the block back and explains a clash beside it", async () => {
    fake.state.tables.org_shifts?.push(shiftRow("s4", "2026-12-25", { group_id: "g-2" }));
    fake.state.onWrite = () => {
      throw new DbError("ORG_SHIFT_OVERLAP");
    };
    await renderConsole(PAGE);
    const target = (await screen.findAllByRole("button", { name: /Planlandı$/ })).find((item) => cellOf(item)?.day === "2026-12-24") as HTMLElement;
    fireEvent.keyDown(target, { key: "m" });
    fireEvent.keyDown(target, { key: "ArrowRight" });
    fireEvent.keyDown(target, { key: "Enter" });
    expect(await screen.findByText("Selin Akın bu saatte başka bir vardiyada: Nermin Çelik, 09:00–13:00.")).toBeTruthy();
    expect(document.querySelector("[data-failed]")?.closest<HTMLElement>("td")?.dataset.day).toBe("2026-12-24");
  });
});

describe("copy week", () => {
  it("keeps existing shifts, skips clashes and lists them", async () => {
    fake.state.tables.org_shifts?.push(shiftRow("t1", "2026-12-30", { group_id: "g-2" }));
    fake.state.onWrite = (_table, values) => {
      if (values.starts_at === "2026-12-31T06:00:00.000Z") throw new DbError("x", "23P01");
    };
    await renderConsole(PAGE);
    await block(/Planlandı$/);
    click("Haftayı kopyala");
    const dialog = screen.getByRole("dialog", { name: "Hafta kopyalansın mı?" });
    expect(within(dialog).getByText(/21–27 Aralık 2026 haftasındaki 3 vardiya/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Haftayı kopyala" }));
    expect(await screen.findByText("1 vardiya eklendi. 2 vardiya atlandı.")).toBeTruthy();
    expect(fake.state.writes.map((write) => write.values.starts_at)).toEqual(["2026-12-28T06:00:00.000Z"]);
    click("Atlananları gör");
    expect(screen.getByText("Çakışma: Nermin Çelik, 09:00–13:00")).toBeTruthy();
    expect(screen.getByText("Bakıcının bu saatte başka vardiyası var")).toBeTruthy();
    expect(window.location.search).toBe("?week=2026-12-28");
  });

  it("says once that a demo organization saves nothing, instead of listing every shift as refused", async () => {
    fake.state.onWrite = () => {
      throw new DbError("ORG_DEMO_READ_ONLY");
    };
    await renderConsole(PAGE);
    await block(/Planlandı$/);
    click("Haftayı kopyala");
    const dialog = screen.getByRole("dialog", { name: "Hafta kopyalansın mı?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Haftayı kopyala" }));
    expect(await within(dialog).findByText("Demo kurumunda değişiklik kaydedilmez.")).toBeTruthy();
    expect(screen.queryByText(/vardiya atlandı/)).toBeNull();
  });
});

describe("shifts whose caregiver account or patient group is gone", () => {
  beforeEach(() => {
    fake.state.tables.org_shifts = [
      shiftRow("s1", "2026-12-21", { caregiver_user_id: null, caregiver_name_snapshot: "Elif Sönmez", note: "Anahtar komşuda" }),
      shiftRow("s2", "2026-12-22", { group_id: null, org_patient_id: "p-4" }),
      shiftRow("s3", "2026-12-22", { group_id: null, org_patient_id: null, starts_at: "2026-12-22T11:00:00.000Z", ends_at: "2026-12-22T12:00:00.000Z" }),
    ];
    fake.state.tables.org_patients?.push(patientRow("4", "Kemal Aydın", { group_id: null, status: "detached" }));
    fake.state.tables.org_visits = [];
  });

  it("keeps them in the week with the names on record, without a link to a group that is gone", async () => {
    await renderConsole(PAGE);
    expect(await block(/^Elif Sönmez \(hesabı silindi\), 09:00–13:00/)).toBeTruthy();
    const kemal = screen.getByRole("rowheader", { name: "Kemal Aydın" });
    expect(kemal.querySelector("a")).toBeNull();
    expect(screen.getByRole("rowheader", { name: "Kayıtta olmayan hasta" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /vardiya ekle, Kemal Aydın$/ })).toBeNull();
    cleanup();
    await renderConsole(`${PAGE}?view=carer`);
    const row = (await screen.findByRole("rowheader", { name: /Elif Sönmez/ })).closest("tr") as HTMLElement;
    expect(within(row).getByText(/^Bu hafta 4/)).toBeTruthy();
    expect(within(row).queryByRole("button", { name: /vardiya ekle/ })).toBeNull();
    /* No initials made from "(hesabı silindi)". */
    expect(row.querySelector(".pc-avatar")?.textContent).toBe("");
    expect(row.querySelector(".pc-avatar svg")).not.toBeNull();
  });

  it("opens them read-only and never lifts them", async () => {
    await renderConsole(PAGE);
    const shift = await block(/^Elif Sönmez/);
    fireEvent.keyDown(shift, { key: "m" });
    fireEvent.keyDown(shift, { key: "ArrowRight" });
    fireEvent.keyDown(shift, { key: "Enter" });
    fireEvent.click(shift);
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/düzenlenemez/)).toBeTruthy();
    expect(dialog.getByText("Not")).toBeTruthy();
    expect(dialog.queryByText(/isteğe bağlı/)).toBeNull();
    expect(dialog.queryByRole("button", { name: /Kaydet|iptal et/ })).toBeNull();
    expect(fake.state.writes).toEqual([]);
  });

  it("does not copy them into the next week and says why", async () => {
    await renderConsole(PAGE);
    await block(/^Elif Sönmez/);
    click("Haftayı kopyala");
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Haftayı kopyala" }));
    fireEvent.click(await screen.findByRole("button", { name: /Atlananları|göster/i }));
    expect(await screen.findAllByText("Bakıcı hesabı ya da hasta grubu artık yok")).toHaveLength(3);
    expect(fake.state.writes).toEqual([]);
  });
});
