import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { memberRow } from "./rows";

/* Leaflet needs a layout jsdom does not have: the map library is replaced, and what it is asked to draw is recorded. */
const drawn = vi.hoisted(() => ({ maps: [] as unknown[], tiles: [] as { url: string; options: Record<string, unknown> }[], markers: [] as { at: unknown; title: unknown }[], fits: [] as unknown[] }));
vi.mock("leaflet", () => {
  const layer = () => { const self = { addTo: () => self, clearLayers: () => undefined, bindTooltip: () => self }; return self; };
  return {
    default: {
      map: (_node: unknown, options: unknown) => { drawn.maps.push(options); return { remove: () => undefined, fitBounds: (_bounds: unknown, fit: unknown) => { drawn.fits.push(fit); } }; },
      tileLayer: (url: string, options: Record<string, unknown>) => { drawn.tiles.push({ url, options }); return layer(); },
      layerGroup: layer,
      divIcon: (options: unknown) => options,
      marker: (at: unknown, options: { title: unknown }) => { drawn.markers.push({ at, title: options.title }); return layer(); },
      latLngBounds: (points: unknown) => points,
    },
  };
});
vi.mock("leaflet/dist/leaflet.css", () => ({}));

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { parseDayMap, parseVisitMapState } = await import("../services/dayMap");
const { MAP_INITIAL_MAX_ZOOM, MAP_MAX_ZOOM, MAP_TILE_URL, MAP_TILES, mapAttributionHtml, resolveMapTiles } = await import("../components/schedule/map/constants");
await import("../components/schedule/map/LeafletMap");

const SOURCES = import.meta.glob<string>(["../**/*.{ts,tsx}", "!../__tests__/**"], { query: "?raw", import: "default", eager: true });
const last = (name: string) => fake.callsOf(name).at(-1);
const stop = (over: Record<string, unknown> = {}) => ({ shift_id: "s1", org_patient_id: "p-1", group_id: "g-1", patient_display_name: "Hatice Yıldırım", caregiver_user_id: "u-selin", caregiver_name: "Selin Akın", starts_at: "2026-12-23T06:00:00Z", ends_at: "2026-12-23T08:00:00Z", seq: 1, lat: 40.99, lng: 29.03, ...over });
const dayMap = (stops: unknown[], over: Record<string, unknown> = {}) => ({ status: "ok", day: "2026-12-23", timezone: "Europe/Istanbul", precision_m: 100, is_truncated: false, without_geo: 0, stops, ...over });
const state = (over: Record<string, unknown> = {}) => ({ is_allowed: true, visit_map_enabled: true, can_edit: true, can_view: true, ...over });
const org = (over: Record<string, unknown> = {}) => ({ id: "o1", name: "Sarmaşık Evde Bakım", legal_name: "Sarmaşık Sağlık Ltd. Şti.", timezone: "Europe/Istanbul", controller_contact_email: null, visit_location_mode: "off", ai_enabled: false, dpa_version: null, dpa_accepted_at: null, dpa_accepted_by: null, ...over });
const ROUTE = "/console/schedule?view=route";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T08:00:00Z") });
  drawn.maps.length = 0; drawn.tiles.length = 0; drawn.markers.length = 0; drawn.fits.length = 0;
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_day_route = () => ({ day: "2026-12-23", timezone: "Europe/Istanbul", caregivers: [] });
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("me", "owner")];
  fake.state.tables.organizations = [org()];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("day map service", () => {
  it("reads the stops, a server's null as 'off', and refuses a stop without a usable position", () => {
    expect(parseDayMap(null)).toBe("off");
    const parsed = parseDayMap(dayMap([stop()], { without_geo: 2 }));
    expect(parsed).toMatchObject({ isLimited: false, withoutGeo: 2, precisionM: 100, stops: [{ shiftId: "s1", patientName: "Hatice Yıldırım", seq: 1, lat: 40.99, lng: 29.03 }] });
    expect(parseDayMap(dayMap([], { status: "limited" }))).toMatchObject({ isLimited: true, stops: [] });
    expect(parseDayMap(dayMap([stop({ lat: 140 })]))).toBeNull();
    expect(parseDayMap(dayMap([stop({ lng: null })]))).toBeNull();
    expect(parseDayMap({ status: "other", day: "2026-12-23", stops: [] })).toBeNull();
    expect(parseVisitMapState(state({ can_view: false }))).toEqual({ isAllowed: true, isEnabled: true, canEdit: true, canView: false });
    expect(parseVisitMapState({})).toBeNull();
  });

  it("keeps leaflet in one file, and the coordinates out of storage, addresses and logs", () => {
    const importing = Object.entries(SOURCES).filter(([, code]) => /from "leaflet|import\("leaflet|leaflet\/dist/.test(code)).map(([path]) => path);
    expect(importing).toEqual(["../components/schedule/map/LeafletMap.tsx"]);
    const mapCode = Object.entries(SOURCES).filter(([path]) => /dayMap|DayMap|schedule\/map\//.test(path)).map(([, code]) => code).join("\n");
    expect(mapCode).not.toMatch(/localStorage|sessionStorage|console\.|withQuery|replaceState|pushState/);
    expect(Object.entries(SOURCES).filter(([, code]) => code.includes("console_day_map")).map(([path]) => path)).toEqual(["../services/dayMap.ts"]);
    expect(mapCode).not.toMatch(/https?:\/\/(?!tile\.openstreetmap\.org|www\.openstreetmap\.org\/copyright|"\))/);
  });
});

describe("tile provider of the day map", () => {
  const OTHER = "https://tiles.ornek.com.tr/{z}/{x}/{y}.png";

  it("is OpenStreetMap unless an address, a name and a credit line are all set", () => {
    expect(MAP_TILES).toEqual({ url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", provider: "OpenStreetMap", attribution: null });
    expect(resolveMapTiles(undefined, undefined, undefined)).toEqual(MAP_TILES);
    expect(resolveMapTiles(OTHER, "Örnek Harita", " ")).toEqual(MAP_TILES);
    expect(resolveMapTiles(OTHER, "", "© Örnek")).toEqual(MAP_TILES);
    expect(resolveMapTiles("http://tiles.ornek.com.tr/{z}/{x}/{y}.png", "Örnek Harita", "© Örnek")).toEqual(MAP_TILES);
    expect(resolveMapTiles("https://tiles.ornek.com.tr/tiles.png", "Örnek Harita", "© Örnek")).toEqual(MAP_TILES);
    expect(resolveMapTiles(` ${OTHER} `, " Örnek Harita ", " © Örnek ")).toEqual({ url: OTHER, provider: "Örnek Harita", attribution: "© Örnek" });
  });

  it("always credits the provider, as text", () => {
    expect(mapAttributionHtml(MAP_TILES, "© OpenStreetMap <katkıcıları>")).toBe('<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap &#60;katkıcıları&#62;</a>');
    expect(mapAttributionHtml({ url: OTHER, provider: "Örnek", attribution: '© Örnek <img src=x onerror="1">' }, "x")).toBe("© Örnek &#60;img src=x onerror=&#34;1&#34;&#62;");
  });
});

describe("map tab of the day route", () => {
  it("is not offered to a coordinator, who is not even asked about", async () => {
    fake.state.rpcs.org_visit_map_state = () => state();
    await renderConsole(ROUTE, "coordinator");
    expect(await screen.findByText("Bu gün için planlı ziyaret yok.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Harita" })).toBeNull();
    expect(fake.callsOf("org_visit_map_state")).toHaveLength(0);
    expect(fake.callsOf("console_day_map")).toHaveLength(0);
  });

  it("is not offered while the switch is off, the permission is missing or the server has no function; the list stays", async () => {
    for (const answer of [() => state({ visit_map_enabled: false, can_view: false }), () => state({ is_allowed: false, can_view: false }), undefined]) {
      if (answer) fake.state.rpcs.org_visit_map_state = answer;
      else delete fake.state.rpcs.org_visit_map_state;
      const view = await renderConsole(`${ROUTE}&tab=map`, "owner");
      expect(await screen.findByText("Bu gün için planlı ziyaret yok.")).toBeTruthy();
      await waitFor(() => expect(screen.queryByRole("button", { name: "Harita" })).toBeNull());
      expect(fake.callsOf("console_day_map")).toHaveLength(0);
      view.unmount();
    }
  });

  it("reads the map only when the tab is opened, draws a marker per stop and keeps the attribution", async () => {
    fake.state.rpcs.org_visit_map_state = () => state();
    fake.state.rpcs.console_day_map = () => dayMap([stop(), stop({ shift_id: "s2", patient_display_name: "Nermin Çelik", seq: 2, lat: 41.01, lng: 29.05 })], { without_geo: 1 });
    await renderConsole(ROUTE, "manager");
    fireEvent.click(await screen.findByRole("button", { name: "Harita" }));
    expect(fake.callsOf("console_day_route").length).toBeGreaterThan(0);
    await waitFor(() => expect(drawn.markers).toHaveLength(2));
    expect(last("console_day_map")).toEqual({ p_org_id: "o1", p_day: "2026-12-23", p_caregiver_user_id: null });
    expect(fake.callsOf("console_day_map")).toHaveLength(1);
    expect(drawn.tiles[0]).toMatchObject({ url: MAP_TILE_URL, options: { maxZoom: MAP_MAX_ZOOM, attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap katkıcıları</a>', referrerPolicy: "origin" } });
    expect(drawn.maps[0]).toMatchObject({ maxZoom: 15 });
    expect(drawn.fits[0]).toMatchObject({ maxZoom: MAP_INITIAL_MAX_ZOOM });
    expect(String(drawn.markers[0]?.title)).toContain("Hatice Yıldırım");
    expect(screen.getByText(/1 ziyaretin konumu yok/)).toBeTruthy();
    expect(screen.getByText(/Haritanın her açılışı denetim kaydına yazılır/)).toBeTruthy();
    expect(screen.getByText("Selin Akın")).toBeTruthy();
    expect(window.location.search).not.toMatch(/4[01]\.\d/);
    fireEvent.click(screen.getByRole("button", { name: "Yenile" }));
    await waitFor(() => expect(fake.callsOf("console_day_map")).toHaveLength(2));
    fireEvent.click(screen.getByRole("button", { name: "Liste" }));
    expect(await screen.findByText("Bu gün için planlı ziyaret yok.")).toBeTruthy();
  });

  it("says so when the day has no stop, when the reads are limited, and when the server switched the map off", async () => {
    fake.state.rpcs.org_visit_map_state = () => state();
    fake.state.rpcs.console_day_map = () => dayMap([]);
    let view = await renderConsole(`${ROUTE}&tab=map`, "owner");
    expect(await screen.findByText("Bu gün için haritada gösterilecek ziyaret yok.")).toBeTruthy();
    expect(drawn.markers).toHaveLength(0);
    view.unmount();
    fake.state.rpcs.console_day_map = () => dayMap([], { status: "limited" });
    view = await renderConsole(`${ROUTE}&tab=map`, "owner");
    expect(await screen.findByText("Son bir saatte harita çok kez açıldı. Bir süre sonra yeniden deneyin.")).toBeTruthy();
    view.unmount();
    fake.state.rpcs.console_day_map = () => null;
    await renderConsole(`${ROUTE}&tab=map`, "owner");
    expect(await screen.findByText("Harita bu kurumda açık değil.")).toBeTruthy();
  });
});

describe("visit map switch in the organisation settings", () => {
  it("lets the owner switch it on after a confirmation, and off at once", async () => {
    let isOn = false;
    fake.state.rpcs.org_visit_map_state = () => state({ visit_map_enabled: isOn, can_view: isOn });
    fake.state.rpcs.org_set_visit_map = ({ p_enabled }) => { isOn = p_enabled === true; return { status: "saved", visit_map_enabled: isOn }; };
    await renderConsole("/console/settings", "owner");
    const toggle = await screen.findByRole("switch", { name: "Ziyaretleri haritada göster" });
    fireEvent.click(toggle);
    expect(fake.callsOf("org_set_visit_map")).toHaveLength(0);
    fireEvent.click(await screen.findByRole("button", { name: "Haritayı aç" }));
    await waitFor(() => expect(last("org_set_visit_map")).toEqual({ p_org_id: "o1", p_enabled: true }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Ziyaretleri haritada göster" }).getAttribute("aria-checked")).toBe("true"));
    fireEvent.click(screen.getByRole("switch", { name: "Ziyaretleri haritada göster" }));
    await waitFor(() => expect(last("org_set_visit_map")).toEqual({ p_org_id: "o1", p_enabled: false }));
  });

  it("is passive while Premuri has not opened the map, and absent for a manager and on a server without it", async () => {
    fake.state.rpcs.org_visit_map_state = () => state({ is_allowed: false, visit_map_enabled: false, can_view: false });
    let view = await renderConsole("/console/settings", "owner");
    const toggle = await screen.findByRole("switch", { name: "Ziyaretleri haritada göster" });
    expect((toggle as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Henüz kullanıma açılmadı.")).toBeTruthy();
    view.unmount();
    view = await renderConsole("/console/settings", "manager");
    await screen.findByRole("heading", { name: "Ziyaret konumu" });
    expect(screen.queryByRole("switch", { name: "Ziyaretleri haritada göster" })).toBeNull();
    view.unmount();
    delete fake.state.rpcs.org_visit_map_state;
    await renderConsole("/console/settings", "owner");
    await screen.findByRole("heading", { name: "Ziyaret konumu" });
    expect(screen.queryByRole("switch", { name: "Ziyaretleri haritada göster" })).toBeNull();
  });
});
