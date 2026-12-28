import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../i18n/locales/en/console.json";
import tr from "../../i18n/locales/tr/console.json";
import { createFake } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";
import { patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
const { activeRailId, facilityRail, isHomeCarePlace } = await import("../components/shell/facilityRail");
const { MENU } = await import("../components/shell/menu");
const { fetchHasHomeCare } = await import("../services/facility/mix");
const { CONSOLE_ROLES } = await import("../types/org");

const HOME_CARE = ["Kurum paneli", "Uyarılar", "Hasta grupları", "Vardiya planı", "Ziyaretler", "Personel", "Personel yükü", "Ekipler", "Rıza", "Raporlar", "Denetim kaydı", "Kullanım", "Ayarlar"];
const FACILITY_GROUP = ["Tesis panosu", "Sakinler", "Yatak haritası", "Vardiya çizelgesi", "Vardiya kayıtları", "Birim personeli", "İlaç çizelgesi", "İstemler", "Kontrollü ilaçlar", "Devir", "Bileklikler", "Olaylar", "Günlük bakım", "Ziyaretçiler"];
const FACILITY_ONLY = ["Tesis panosu", "Uyarılar", "Olaylar", "Sakinler", "Yatak haritası", "İlaç çizelgesi", "İstemler", "Kontrollü ilaçlar", "Günlük bakım", "Devir", "Bileklikler", "Ziyaretçiler", "Vardiya çizelgesi", "Vardiya kayıtları", "Birim personeli", "Personel", "Personel yükü", "Ekipler", "Raporlar", "Denetim kaydı", "Kullanım", "Ayarlar"];

const resident = (id: string, over: Record<string, unknown> = {}) => patientRow(id, `Sakin ${id}`, { facility_id: "f1", ...over });
const headings = () => [...document.querySelectorAll(".pc-rail__heading")].map((node) => node.textContent);
const railLinks = () => [...document.querySelectorAll(".pc-rail__item > span:not(.pc-rail__indicator, .pc-rail__badge)")].map((node) => node.textContent);
const current = () => [...document.querySelectorAll(".pc-rail__item[aria-current='page']")].map((node) => node.getAttribute("href"));
const registerReads = () => fake.state.reads.filter((table) => table === "org_patients").length;
const railIs = (names: string[]) => waitFor(() => expect(railLinks()).toEqual(names));
const textAt = (texts: unknown, key: string): unknown => key.split(".").reduce<unknown>((node, part) => (typeof node === "object" && node !== null ? (node as Record<string, unknown>)[part] : undefined), texts);

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
});
afterEach(cleanup);

describe("the rail of a home-care organisation (mode off)", () => {
  it("is the menu it always was, and the register is not asked about residents", async () => {
    seedFacility(fake, null);
    /* An address without a page: nothing but the shell reads. */
    await renderConsole("/console/nowhere");
    await waitFor(() => expect(fake.state.reads).toContain("organizations"));
    await railIs(HOME_CARE);
    expect(headings()).toEqual(["Operasyon", "Yönetim"]);
    expect(registerReads()).toBe(0);
  });
});

describe("the rail of a facility that also has home-care patients (mixed)", () => {
  it("keeps the home-care menu and the facility group below it", async () => {
    await renderConsole("/console/teams");
    await railIs([...HOME_CARE, ...FACILITY_GROUP]);
    expect(headings()).toEqual(["Operasyon", "Yönetim", "Tesis"]);
  });

  it.each([["the register cannot be read", () => { fake.state.failing.add("org_patients"); }], ["a resident row sits beside a home-care one", () => { fake.state.tables.org_patients = [resident("1"), patientRow("2", "Evde")]; }]])("stays as it was when %s", async (_name, arrange) => {
    arrange();
    await renderConsole("/console/teams");
    await railIs([...HOME_CARE, ...FACILITY_GROUP]);
    await waitFor(() => expect(registerReads()).toBeGreaterThan(0));
    expect(headings()).toContain("Tesis");
  });

  it("opens the overview at the home address", async () => {
    await renderConsole("/console");
    await waitFor(() => expect(fake.callsOf("console_group_overview_page").length).toBeGreaterThan(0));
    expect(window.location.pathname).toBe("/console");
  });
});

describe("the rail of a facility without home-care patients", () => {
  beforeEach(() => {
    fake.state.tables.org_patients = [resident("1"), resident("2", { status: "pending_consent" }), patientRow("old", "Arşiv", { status: "archived" })];
  });

  it("has three groups in the facility's words and none of the home-care pages", async () => {
    await renderConsole("/console/teams");
    await railIs(FACILITY_ONLY);
    expect(headings()).toEqual(["Operasyon", "Planlama", "Yönetim"]);
    for (const href of ["/console", "/console?view=manage", "/console?view=consent", "/console/schedule", "/console/visits"]) expect(document.querySelector(`.pc-rail a[href="${href}"]`)).toBeNull();
    expect(current()).toEqual(["/console/teams"]);
  });

  it("keeps each item for the roles that had it", async () => {
    await renderConsole("/console/teams", "coordinator");
    await railIs(FACILITY_ONLY.filter((name) => !["Personel", "Personel yükü", "Denetim kaydı", "Kullanım"].includes(name)));
  });

  it("marks the longest matching address, and a resident's records as the residents", async () => {
    await renderConsole(FACILITY_PATHS.unitStaff);
    await railIs(FACILITY_ONLY);
    expect(current()).toEqual([FACILITY_PATHS.unitStaff]);
    cleanup();
    await renderConsole("/console/patients/g-1");
    await railIs(FACILITY_ONLY);
    expect(current()).toEqual([FACILITY_PATHS.residents]);
  });

  it("sends the bare home address to the facility board without reading the overview", async () => {
    await renderConsole("/console");
    await waitFor(() => expect(window.location.pathname).toBe(FACILITY_PATHS.board));
    await railIs(FACILITY_ONLY);
    expect(current()).toEqual([FACILITY_PATHS.board]);
    expect(fake.callsOf("console_group_overview_page")).toEqual([]);
  });

  it("still answers a home-care view by its address, with the rail that has the page in it", async () => {
    await renderConsole("/console?view=manage");
    await waitFor(() => expect(registerReads()).toBeGreaterThan(0));
    await railIs([...HOME_CARE, ...FACILITY_GROUP]);
    expect(window.location.pathname + window.location.search).toBe("/console?view=manage");
    expect(current()).toContain("/console?view=manage");
  });

  it("leaves the shift plan's keys out of the shortcuts list", async () => {
    await renderConsole("/console/teams");
    await railIs(FACILITY_ONLY);
    fireEvent.keyDown(document.body, { key: "?" });
    expect(await screen.findByRole("dialog", { name: tr.shortcuts.title })).toBeTruthy();
    expect(screen.getByText(tr.shortcuts.alerts)).toBeTruthy();
    expect(screen.queryByText(tr.shortcuts.schedule)).toBeNull();
  });

  it("goes back to the plain menu when the server says the mode is gone", async () => {
    delete fake.state.rpcs.org_facility_overview;
    await renderConsole(FACILITY_PATHS.board);
    await railIs(HOME_CARE);
  });
});

describe("the shortcuts list elsewhere", () => {
  it("keeps the shift plan's keys for a mixed organisation", async () => {
    await renderConsole("/console/teams");
    await railIs([...HOME_CARE, ...FACILITY_GROUP]);
    fireEvent.keyDown(document.body, { key: "?" });
    expect(await screen.findByText(tr.shortcuts.schedule)).toBeTruthy();
  });
});

describe("the facility rail (model)", () => {
  it("groups the pages in order and filters by role", () => {
    const owner = facilityRail("owner");
    expect(owner.map((section) => section.id)).toEqual(["operations", "planning", "management"]);
    expect(owner.map((section) => section.items.map((item) => item.id))).toEqual([
      ["board", "alerts", "incidents", "residents", "beds", "meds", "orders", "controlled", "care", "handover", "wristbands", "visitors"],
      ["roster", "duty", "unitStaff"],
      ["staff", "staffLoad", "teams", "reports", "audit", "billing", "settings"],
    ]);
    expect(facilityRail("manager")[2]?.items.map((item) => item.id)).toEqual(["staff", "staffLoad", "teams", "reports", "audit", "settings"]);
    expect(facilityRail("coordinator")[2]?.items.map((item) => item.id)).toEqual(["teams", "reports", "settings"]);
  });

  it("knows a home-care page from the home address and from a care group's own page", () => {
    expect(isHomeCarePlace("/console", null)).toBe(false);
    expect(isHomeCarePlace("/console", "manage")).toBe(true);
    expect(isHomeCarePlace("/console", "consent")).toBe(true);
    expect(isHomeCarePlace("/console/schedule", null)).toBe(true);
    expect(isHomeCarePlace("/console/visits", null)).toBe(true);
    expect(isHomeCarePlace("/console/patients/new", null)).toBe(true);
    expect(isHomeCarePlace("/console/patients/g-1", null)).toBe(false);
    expect(isHomeCarePlace("/console/alerts", null)).toBe(false);
    expect(isHomeCarePlace(FACILITY_PATHS.beds, null)).toBe(false);
  });

  it("finds the active item by the longest address", () => {
    const rail = facilityRail("owner");
    expect(activeRailId(rail, FACILITY_PATHS.beds)).toBe("beds");
    expect(activeRailId(rail, FACILITY_PATHS.structure)).toBe("board");
    expect(activeRailId(rail, FACILITY_PATHS.admit)).toBe("residents");
    expect(activeRailId(rail, FACILITY_PATHS.controlled)).toBe("controlled");
    expect(activeRailId(rail, "/console/staff/m-1")).toBe("staff");
    expect(activeRailId(rail, "/console/nowhere")).toBeNull();
  });

  it.each([["tr", tr], ["en", en]] as const)("has a %s text for every group heading and item of every rail", (_lang, texts) => {
    const keys = [
      ...["operations", "planning", "management"].map((id) => `shell.${id}`),
      "facility.menu.heading",
      ...MENU.map((item) => `menu.items.${item.labelKey}`),
      ...CONSOLE_ROLES.flatMap((role) => facilityRail(role).flatMap((section) => [`shell.${section.id}`, ...section.items.map((item) => item.labelKey)])),
    ];
    expect(keys.length).toBeGreaterThan(30);
    expect(keys.filter((key) => typeof textAt(texts, key) !== "string" || textAt(texts, key) === "")).toEqual([]);
  });
});

describe("the home-care question", () => {
  it("is no only when every register row is a resident or archived", async () => {
    fake.state.tables.org_patients = [resident("1"), patientRow("old", "Arşiv", { status: "archived" })];
    expect(await fetchHasHomeCare("o1")).toBe(false);
    fake.state.tables.org_patients = [];
    expect(await fetchHasHomeCare("o1")).toBe(false);
    fake.state.tables.org_patients = [resident("1"), patientRow("2", "Evde", { status: "detached" })];
    expect(await fetchHasHomeCare("o1")).toBe(true);
  });

  it("is yes on every doubt", async () => {
    fake.state.tables.org_patients = [resident("1")];
    fake.state.failing.add("org_patients");
    expect(await fetchHasHomeCare("o1")).toBe(true);
  });
});
