import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { FACILITY_TABLES, seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { fetchFacilityMode } = await import("../services/facility/mode");
const { FACILITY_PATHS } = await import("../routes/facilityPaths");

const facilityReads = () => fake.state.reads.filter((table) => (FACILITY_TABLES as readonly string[]).includes(table));
const facilityCalls = () => fake.state.calls.filter((call) => /^org_(facility|unit|room|bed|structure|resident|shift_template|coordinator_set_units|staff_set)/.test(call.name));
const modeReads = () => fake.state.reads.filter((table) => table === "organizations").length;
const settled = () => waitFor(() => expect(modeReads()).toBeGreaterThan(0));
const railHeading = () => screen.queryByText("Tesis", { selector: ".pc-rail__heading" });

beforeEach(() => {
  fake = createFake();
  seedFacility(fake, null);
});
afterEach(cleanup);

describe("the mode read", () => {
  const NOW = new Date("2026-12-26T12:00:00Z");
  it("is on only from the moment the server names", async () => {
    fake.state.tables.organizations = [{ id: "o1", facility_mode_from: "2026-12-01T00:00:00Z" }];
    expect(await fetchFacilityMode("o1", NOW)).toBe(true);
    fake.state.tables.organizations = [{ id: "o1", facility_mode_from: "2027-01-05T00:00:00Z" }];
    expect(await fetchFacilityMode("o1", NOW)).toBe(false);
  });
  it.each([["no value", [{ id: "o1", facility_mode_from: null }]], ["no column on the server", [{ id: "o1" }]], ["an unreadable value", [{ id: "o1", facility_mode_from: "soon" }]], ["no row", []]])("is off with %s", async (_name, rows) => {
    fake.state.tables.organizations = rows;
    expect(await fetchFacilityMode("o1", NOW)).toBe(false);
  });
  it("is off when the read fails, and never throws", async () => {
    fake.state.failing.add("organizations");
    expect(await fetchFacilityMode("o1", NOW)).toBe(false);
  });
});

describe("a home-care organisation (mode off)", () => {
  it("shows no facility section and asks the server for nothing but the one mode read", async () => {
    await renderConsole("/console/teams");
    await settled();
    await screen.findByRole("navigation");
    expect(railHeading()).toBeNull();
    for (const path of Object.values(FACILITY_PATHS)) expect(document.querySelector(`a[href="${path}"]`)).toBeNull();
    expect(modeReads()).toBe(1);
    expect(facilityReads()).toEqual([]);
    expect(facilityCalls()).toEqual([]);
  });

  it.each(Object.values(FACILITY_PATHS))("answers %s as the console answered it before", async (path) => {
    await renderConsole(path);
    await settled();
    await waitFor(() => expect(document.querySelector(".pc-loading, [aria-busy='true']")).toBeNull());
    expect(railHeading()).toBeNull();
    expect(facilityReads()).toEqual([]);
    expect(facilityCalls()).toEqual([]);
    expect(modeReads()).toBe(1);
  });

  it("stays off when the mode cannot be read", async () => {
    fake.state.failing.add("organizations");
    await renderConsole(FACILITY_PATHS.board);
    await settled();
    expect(railHeading()).toBeNull();
    expect(facilityReads()).toEqual([]);
    expect(facilityCalls()).toEqual([]);
  });
});

describe("a facility organisation (mode on)", () => {
  beforeEach(() => seedFacility(fake));

  it("adds the facility section to the rail and opens the board", async () => {
    await renderConsole(FACILITY_PATHS.board);
    expect(await screen.findByText("Tesis", { selector: ".pc-rail__heading" })).toBeTruthy();
    for (const name of ["Tesis panosu", "Sakinler", "Yatak haritası", "Vardiya çizelgesi", "Vardiya kayıtları", "Birim personeli"]) expect(screen.getByRole("link", { name })).toBeTruthy();
    expect(await screen.findByText("1 / 3 yatak dolu", { selector: ".pc-board__total *" })).toBeTruthy();
    expect(modeReads()).toBe(1);
  });

  it("hides owner-only pages from a coordinator", async () => {
    await renderConsole(FACILITY_PATHS.structure, "coordinator");
    await screen.findByText("Tesis", { selector: ".pc-rail__heading" });
    expect(fake.state.reads).not.toContain("org_rooms");
  });

  it.each([["FACILITY_DISABLED", () => { throw new DbError("FACILITY_DISABLED"); }], ["a function the server does not have", undefined]] as const)("goes dark when the server answers %s", async (_name, handler) => {
    if (handler) fake.state.rpcs.org_facility_overview = handler;
    else delete fake.state.rpcs.org_facility_overview;
    await renderConsole(FACILITY_PATHS.board);
    await waitFor(() => expect(fake.callsOf("org_facility_overview").length).toBeGreaterThan(0));
    await waitFor(() => expect(railHeading()).toBeNull());
  });
});
