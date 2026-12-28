import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { createFake } from "./fakeSupabase";
import { FACILITY_TABLES, facilityRow, seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { orgKindOf } = await import("../hooks/facility/useFacilityKind");

const HOME = "/console/teams";
const KIND_LABELS = ["Huzurevi", "Bakım merkezi", "Karma tesis"];
const withKind = (kind: string, over: Record<string, unknown> = {}) => facilityRow({ kind, seen_deadline: "11:00:00", night_check_time: "23:00:00", module_overrides: {}, ...over });
const label = () => document.querySelector(".pc-account__trigger .pc-orgkind");
const modeReads = () => fake.state.reads.filter((table) => table === "organizations").length;
const facilityReads = () => fake.state.reads.filter((table) => (FACILITY_TABLES as readonly string[]).includes(table));
const railReady = () => screen.findByText("Tesis", { selector: ".pc-rail__heading" });
/** Long enough for every read the label could have started to answer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
});
afterEach(cleanup);

describe("the kind of an organisation", () => {
  it("is the shared kind, mixed when they differ, nothing with no facility", () => {
    expect(orgKindOf(["rest_home", "rest_home"])).toBe("rest_home");
    expect(orgKindOf(["rest_home", "care_center"])).toBe("mixed");
    expect(orgKindOf([])).toBeNull();
  });
});

describe("the organisation type label (mode on)", () => {
  it.each([["rest_home", "Huzurevi", "Rest home"], ["care_center", "Bakım merkezi", "Care centre"], ["mixed", "Karma tesis", "Mixed facility"]])("names a %s facility in Turkish and in English", async (kind, tr, en) => {
    fake.state.tables.org_facilities = [withKind(kind)];
    await renderConsole(HOME);
    await waitFor(() => expect(label()?.textContent).toBe(`Kurum türü: ${tr}`));
    expect(label()?.querySelector(".pc-tag")?.textContent).toBe(tr);
    await act(() => i18n.changeLanguage("en"));
    expect(label()?.textContent).toBe(`Organization type: ${en}`);
    await act(() => i18n.changeLanguage("tr"));
    expect(modeReads()).toBe(1);
  });

  it("says mixed for facilities of different kinds", async () => {
    fake.state.tables.org_facilities = [withKind("rest_home"), withKind("care_center", { id: "f2", name: "Ihlamur Bakım Merkezi" })];
    await renderConsole(HOME);
    await waitFor(() => expect(label()?.textContent).toContain("Karma tesis"));
  });

  it("keeps the shared kind of several facilities and leaves a closed one out", async () => {
    fake.state.tables.org_facilities = [withKind("rest_home"), withKind("rest_home", { id: "f2", name: "Ihlamur Huzurevi" }), withKind("care_center", { id: "f3", name: "Kapanan Tesis", status: "closed" })];
    await renderConsole(HOME);
    await waitFor(() => expect(label()?.textContent).toContain("Huzurevi"));
  });

  it("renders nothing while the kind is being read", async () => {
    fake.state.tables.org_facilities = [withKind("rest_home")];
    const from = fake.client.from.bind(fake.client);
    const hang: unknown = new Proxy({}, { get: (_target, prop) => (prop === "then" ? () => undefined : () => hang) });
    vi.spyOn(fake.client, "from").mockImplementation(((table: string) => (table === "org_facilities" ? hang : from(table))) as typeof fake.client.from);
    await renderConsole(HOME);
    await railReady();
    await settle();
    expect(label()).toBeNull();
  });

  it.each([
    ["the facilities cannot be read", () => fake.state.failing.add("org_facilities")],
    ["the server has no kind column", () => { fake.state.tables.org_facilities = [facilityRow()]; }],
    ["one of two kinds cannot be read", () => { fake.state.tables.org_facilities = [withKind("rest_home"), facilityRow({ id: "f2", name: "Ihlamur Huzurevi" })]; }],
    ["there is no facility yet", () => { fake.state.tables.org_facilities = []; }],
  ])("renders nothing when %s", async (_name, arrange) => {
    arrange();
    await renderConsole(HOME);
    await railReady();
    await settle();
    expect(label()).toBeNull();
    for (const text of KIND_LABELS) expect(screen.queryByText(text)).toBeNull();
  });
});

describe("the organisation type label (mode off)", () => {
  it("renders nothing and asks the server for nothing but the one mode read", async () => {
    seedFacility(fake, null);
    fake.state.tables.org_facilities = [withKind("rest_home")];
    await renderConsole(HOME);
    await waitFor(() => expect(modeReads()).toBeGreaterThan(0));
    await screen.findByRole("navigation");
    await settle();
    expect(label()).toBeNull();
    for (const text of [...KIND_LABELS, "Evde bakım"]) expect(screen.queryByText(text)).toBeNull();
    expect(modeReads()).toBe(1);
    expect(facilityReads()).toEqual([]);
  });
});
