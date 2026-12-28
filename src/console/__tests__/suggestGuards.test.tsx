import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiState } from "./consoleAiData";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";
import { memberRow } from "./rows";
import { facilityInputs, homeInputs, patternsAnswer, WEEK } from "./suggestData";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { PATHS } = await import("../routes/paths");
const { FACILITY_PATHS } = await import("../routes/facilityPaths");

const schedule = `${PATHS.schedule}?week=${WEEK}`;
const button = () => screen.queryByRole("button", { name: "Öneri hazırla" });
const prepare = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Öneri hazırla" }));
  fireEvent.click(await screen.findByRole("button", { name: "Taslağı hazırla" }));
  await screen.findByText("Taslak · henüz yayınlanmadı");
};
const publish = () => {
  click("3 vardiyayı yayınla");
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "3 vardiyayı yayınla" }));
};
const writes = () => {
  let count = 0;
  fake.state.onWrite = (table) => { if (table === "org_shifts") count += 1; };
  return () => count;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-03-01T09:00:00+03:00"));
  fake = createFake();
  fake.state.rpcs.console_ai_state = () => aiState({ features: ["shifts", "patterns"] });
  fake.state.rpcs.console_roster_inputs = () => homeInputs();
  fake.state.rpcs.console_patterns = (args) => patternsAnswer(args);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("publishing an old draft", () => {
  it("stops and shows what changed", async () => {
    const written = writes();
    await renderConsole(schedule);
    await prepare();
    const changed = homeInputs();
    fake.state.rpcs.console_roster_inputs = () => ({ ...changed, staff: changed.staff.map((item) => ({ ...item, absences: [{ from: "2030-03-11", to: "2030-03-11" }] })) });
    publish();
    expect(await screen.findByText(/Taslak hazırlandıktan sonra bilgiler değişti/)).toBeTruthy();
    expect(screen.getByText(/o gün müsait değil/)).toBeTruthy();
    expect(written()).toBe(0);
  });

  it("publishes nothing when the facts cannot be read again", async () => {
    const written = writes();
    await renderConsole(schedule);
    await prepare();
    fake.state.rpcs.console_roster_inputs = () => { throw new DbError("NOT_ALLOWED"); };
    publish();
    expect(await screen.findByText(/Güncel bilgiler okunamadı/)).toBeTruthy();
    expect(written()).toBe(0);
  });
});

describe("who and when", () => {
  const coordinator = (bound: boolean) => {
    seedFacility(fake);
    fake.state.tables.org_members = [...(fake.state.tables.org_members ?? []), memberRow("me", "coordinator")];
    fake.state.tables.org_member_units = bound ? [{ org_id: "o1", org_member_id: "m-me", unit_id: "un-1" }] : [];
  };

  it("offers home care to a coordinator only without units of their own", async () => {
    coordinator(false);
    await renderConsole(schedule, "coordinator");
    expect(await screen.findByRole("button", { name: "Öneri hazırla" })).toBeTruthy();
    cleanup();
    coordinator(true);
    const { client } = await renderConsole(schedule, "coordinator");
    await screen.findByRole("button", { name: /Vardiya ekle/ });
    /* Only once everything is read does a missing button mean a refusal. */
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(button()).toBeNull();
  });

  it("says so when the server refuses anyway, without a retry", async () => {
    fake.state.rpcs.console_roster_inputs = () => { throw new DbError("NOT_ALLOWED"); };
    await renderConsole(schedule);
    fireEvent.click(await screen.findByRole("button", { name: "Öneri hazırla" }));
    expect(await screen.findByText(/Birime bağlı koordinatörler/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tekrar dene" })).toBeNull();
  });

  it("is off for a week more than 90 days ahead", async () => {
    vi.setSystemTime(new Date("2029-11-01T09:00:00+03:00"));
    await renderConsole(schedule);
    const open = await screen.findByRole("button", { name: "Öneri hazırla" });
    expect(open.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(open);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the unit warnings on a phone, day by day", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    seedFacility(fake);
    fake.state.rpcs.console_roster_inputs = () => facilityInputs();
    await renderConsole(`${FACILITY_PATHS.roster}?week=${WEEK}&unit=un-1`);
    await prepare();
    expect(screen.getByText(/Personel başına sakin/)).toBeTruthy();
    expect(screen.getByText(/Sağlık personeli/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /uyarı var/ }).length).toBeGreaterThan(0);
    vi.unstubAllGlobals();
  });
});

describe("pattern numbers and links", () => {
  const open = async () => {
    await renderConsole(PATHS.reports);
    fireEvent.click(await screen.findByRole("button", { name: "Örüntüler" }));
    await screen.findByText(/En çok kayıt/);
  };
  const hrefs = (table: string) => within(screen.getByRole("table", { name: table })).queryAllByRole("link").map((link) => link.getAttribute("href") ?? "");

  it("keeps the unit filter in links and counts the chosen kind", async () => {
    await open();
    fireEvent.change(screen.getByLabelText("Birim"), { target: { value: "un-1" } });
    await waitFor(() => expect(hrefs("Tür")[0]).toContain("unit=un-1"));
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "injury" } });
    expect(await screen.findByText(/Kayıt: 3 ·/)).toBeTruthy();
  });

  it("shows a mixed facility's records without a unit apart, and links no kind there", async () => {
    fake.state.rpcs.console_patterns = (args) => {
      const answer = patternsAnswer(args);
      const [care] = answer.sections;
      return { ...answer, sections: [...answer.sections, { ...care, type: "unassigned", units: [], by_unit: [] }] };
    };
    await open();
    expect(hrefs("Tür")).toHaveLength(0);
    expect(hrefs("Birim").length).toBeGreaterThan(0);
    click("Çınar · Birimsiz");
    expect(screen.queryByLabelText("Birim")).toBeNull();
    expect(screen.queryByRole("table", { name: "Birim" })).toBeNull();
    expect(hrefs("Tür")).toHaveLength(0);
  });

  it("shows loading, not the old numbers, while the period changes", async () => {
    await open();
    fake.state.rpcs.console_patterns = () => new Promise(() => undefined);
    fireEvent.change(screen.getByLabelText("Dönem"), { target: { value: "6" } });
    expect(screen.queryByText(/En çok kayıt/)).toBeNull();
    expect(screen.getByLabelText("Dönem")).toBeTruthy();
  });
});
