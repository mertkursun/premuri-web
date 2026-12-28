import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiState } from "./consoleAiData";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";
import { facilityInputs, homeInputs, patternsAnswer, WEEK } from "./suggestData";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { PATHS } = await import("../routes/paths");
const { FACILITY_PATHS } = await import("../routes/facilityPaths");

const features = (list: string[]) => { fake.state.rpcs.console_ai_state = () => aiState({ features: list }); };
const schedule = `${PATHS.schedule}?week=${WEEK}`;
const prepare = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Öneri hazırla" }));
  fireEvent.click(await screen.findByRole("button", { name: "Taslağı hazırla" }));
  await screen.findByText("Taslak · henüz yayınlanmadı");
};

beforeEach(() => {
  /* The sample week is in 2030, and no proposal is offered further than 90 days ahead. */
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-03-01T09:00:00+03:00"));
  fake = createFake();
  features(["shifts", "patterns"]);
  fake.state.rpcs.console_roster_inputs = () => homeInputs();
  fake.state.rpcs.console_patterns = (args) => patternsAnswer(args);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("roster proposal", () => {
  it("draws nothing while the server has no console features", async () => {
    delete fake.state.rpcs.console_ai_state;
    await renderConsole(schedule);
    await screen.findByRole("button", { name: /Vardiya ekle/ });
    expect(screen.queryByRole("button", { name: "Öneri hazırla" })).toBeNull();
    cleanup();
    features(["briefing"]);
    await renderConsole(schedule);
    await screen.findByRole("button", { name: /Vardiya ekle/ });
    expect(screen.queryByRole("button", { name: "Öneri hazırla" })).toBeNull();
  });

  it("builds a draft without writing, then publishes each shift once", async () => {
    await renderConsole(schedule);
    await prepare();
    /* Monday and Tuesday of Ayşe Demir, Wednesday of Hasan Şahin; Thursday is already on the plan. */
    expect(screen.getByRole("button", { name: "3 vardiyayı yayınla" })).toBeTruthy();
    const writes = () => fake.state.calls.filter((call) => call.name.includes("org_shifts") && /insert/i.test(JSON.stringify(call)));
    expect(writes()).toHaveLength(0);
    click("3 vardiyayı yayınla");
    const dialog = screen.getByRole("dialog", { name: "3 vardiya yayınlansın mı?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "3 vardiyayı yayınla" }));
    await waitFor(() => expect(screen.queryByText("Taslak · henüz yayınlanmadı")).toBeNull());
  });

  it("keeps what the server refused in the draft and sends only that again", async () => {
    let tries = 0;
    fake.state.onWrite = (table) => {
      if (table !== "org_shifts") return;
      tries += 1;
      if (tries === 2) throw new DbError("ORG_SHIFT_OVERLAP");
    };
    await renderConsole(schedule);
    await prepare();
    const publish = (name: string) => {
      click(name);
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /vardiyayı yayınla/ }));
    };
    publish("3 vardiyayı yayınla");
    expect(await screen.findByText("Eklenen: 2. Eklenemeyen: 1. Eklenemeyenler taslakta duruyor.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Eklenemedi$/ })).toBeTruthy();
    expect(fake.state.writes).toHaveLength(2);
    publish("Kalanları yeniden dene");
    await waitFor(() => expect(screen.queryByText("Taslak · henüz yayınlanmadı")).toBeNull());
    expect(fake.state.writes).toHaveLength(3);
    const starts = fake.state.writes.map((write) => `${String(write.values.group_id)} ${String(write.values.starts_at)}`);
    expect(new Set(starts).size).toBe(3);
  });

  it("asks before throwing a draft away", async () => {
    await renderConsole(schedule);
    await prepare();
    click("Plana dön");
    const dialog = screen.getByRole("dialog", { name: "Taslak silinsin mi?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Taslakta kal" }));
    expect(screen.getByText("Taslak · henüz yayınlanmadı")).toBeTruthy();
  });

  it("opens a proposal with its reasons and can take it out", async () => {
    await renderConsole(schedule);
    await prepare();
    fireEvent.click(screen.getAllByRole("button", { name: /^Öneri: Elif Kaya/ })[0] as HTMLElement);
    expect(await screen.findByText(/Son 4 haftada bu hastaya ziyaret/)).toBeTruthy();
    click("Taslaktan çıkar");
    expect(await screen.findByRole("button", { name: "2 vardiyayı yayınla" })).toBeTruthy();
  });

  it("gives no proposal when availability cannot be read, and none for a past week", async () => {
    fake.state.rpcs.console_roster_inputs = () => new DbError("42501", "NOT_ALLOWED");
    await renderConsole(schedule);
    fireEvent.click(await screen.findByRole("button", { name: "Öneri hazırla" }));
    expect(await screen.findByText("Müsaitlik bilgisi okunamadı; öneri hazırlanmadı.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Taslağı hazırla" })).toBeNull();
    cleanup();
    await renderConsole(`${PATHS.schedule}?week=2020-03-09`);
    const button = await screen.findByRole("button", { name: "Öneri hazırla" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
  });

  it("fills a unit's shifts up to the ratio and writes through the roster function", async () => {
    seedFacility(fake);
    features(["shifts"]);
    fake.state.rpcs.console_roster_inputs = () => facilityInputs("un-1");
    fake.state.rpcs.org_unit_shift_create = () => "shift-1";
    await renderConsole(`${FACILITY_PATHS.roster}?week=${WEEK}&unit=un-1`);
    await prepare();
    expect(fake.callsOf("console_roster_inputs")).toEqual([{ p_org_id: "o1", p_week_start: WEEK, p_facility_id: "f1" }]);
    click("14 vardiyayı yayınla");
    fireEvent.click(within(screen.getByRole("dialog", { name: "14 vardiya yayınlansın mı?" })).getByRole("button", { name: "14 vardiyayı yayınla" }));
    await waitFor(() => expect(fake.callsOf("org_unit_shift_create")).toHaveLength(14));
  });
});

describe("incident patterns", () => {
  const openPatterns = async () => {
    await renderConsole(PATHS.reports);
    fireEvent.click(await screen.findByRole("button", { name: "Örüntüler" }));
    await screen.findByText(/En çok kayıt: 04.00–08.00 \(17\)/);
  };

  it("is reached from Reports only, and only with the feature", async () => {
    await openPatterns();
    expect(within(screen.getByRole("table", { name: "Gün ve saat" })).getAllByRole("row")).toHaveLength(8);
    click("Evde bakım");
    expect(screen.getByText("Yeterli kayıt yok")).toBeTruthy();
    cleanup();
    features([]);
    await renderConsole(PATHS.reports);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("button", { name: "Örüntüler" })).toBeNull();
  });

  it("asks the server to filter by unit, kind and area", async () => {
    await openPatterns();
    const last = () => fake.callsOf("console_patterns").at(-1);
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "injury" } });
    expect(await screen.findByText(/Bu türde yeterli kayıt yok/)).toBeTruthy();
    expect(screen.getByRole("table", { name: "Tür" })).toBeTruthy();
    expect(last()).toMatchObject({ p_kind: "injury", p_facility_id: null, p_unit_id: null });
    fireEvent.change(screen.getByLabelText("Birim"), { target: { value: "un-1" } });
    await waitFor(() => expect(last()).toMatchObject({ p_unit_id: "un-1", p_facility_id: "f1" }));
    click("Evde bakım");
    fireEvent.change(screen.getByLabelText("Bölge"), { target: { value: "Moda" } });
    await waitFor(() => expect(last()).toMatchObject({ p_area: "Moda", p_facility_id: null, p_kind: null }));
  });
});
