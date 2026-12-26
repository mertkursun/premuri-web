import type { QueryClient } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx", "../components/facility/wristbands/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");

const OLD = "a1".repeat(32);
const MADE = "b2".repeat(32);
const place = { unit_id: "un-1", unit_name: "1. Kat", room_name: "101", bed_label: "A" };
const band = (id: string, name: string, token: string | null) => ({ org_patient_id: `p-${id}`, group_id: `g-${id}`, display_name: name, birth_year: 1944, status: "admitted", ...place, has_token: token !== null, issued_at: token ? "2026-12-20T09:00:00Z" : null, issued_by: null, issued_by_name: token ? "Ece Tan" : null });
type ScanArgs = { p_with_tokens: boolean };
const printCalls = () => fake.callsOf("org_facility_scan_tokens").filter((args) => (args as ScanArgs).p_with_tokens);

/**
 * Everywhere a code could outlive the view or leave the page: the address, both storages, the document, the query KEYS and
 * the log. While the view is open the answer itself is in memory (the view draws from it); `isOpen: false` adds the cached data.
 */
const stored = (storage: Storage) => Object.keys(storage).map((key) => `${key}=${storage.getItem(key) ?? ""}`).join("\n");
function traces(client: QueryClient, logged: readonly ReturnType<typeof vi.spyOn>[], isOpen: boolean): string {
  const cache = client.getQueryCache().getAll().map((query) => (isOpen ? [query.queryKey] : [query.queryKey, query.state.data, query.state.error]));
  const log = logged.flatMap((spy) => spy.mock.calls);
  return [window.location.href, stored(window.localStorage), stored(window.sessionStorage), document.documentElement.outerHTML, JSON.stringify(cache), JSON.stringify(log)].join("\n");
}
const CODES = new RegExp(`${OLD}|${MADE}`);

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
  const issued = new Set<string>();
  fake.state.rpcs.org_facility_scan_tokens = (args) => {
    const withTokens = (args as ScanArgs).p_with_tokens;
    const second = issued.has("p-2") ? MADE : null;
    return {
      facility_id: "f1", resident_scan_required: false, is_truncated: false,
      items: [{ ...band("1", "Ayten Demir", OLD), token: withTokens ? OLD : null }, { ...band("2", "Zehra Kılıç", second), token: withTokens ? second : null }],
    };
  };
  fake.state.rpcs.facility_resident_token = (args) => {
    issued.add((args as { p_org_patient_id: string }).p_org_patient_id);
    return { token: MADE, issued_at: "2026-12-27T09:00:00Z", is_new: true };
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("wristband print view", () => {
  it("asks for the codes only when the view opens, draws them as symbols, and keeps none after it closes", async () => {
    const logged = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => undefined));
    const print = vi.fn();
    vi.stubGlobal("print", print);
    const { client } = await renderConsole(FACILITY_PATHS.wristbands);
    expect(await screen.findByText("Kodu var")).toBeTruthy();
    expect(printCalls()).toEqual([]);
    expect(screen.getByText(/^1 sakinin bileklik kodu yok\. Yazdırma görünümünde/)).toBeTruthy();

    click("Bileklikleri yazdır");
    const symbol = await screen.findByRole("img", { name: "Ayten Demir için bileklik kodu" });
    expect(printCalls()).toEqual([{ p_facility_id: "f1", p_unit_id: null, p_with_tokens: true }]);
    /* Version 6 at level Q is the smallest symbol that holds 64 bytes: 41 modules and a quiet zone of 4 on each side. */
    expect(symbol.getAttribute("viewBox")).toBe("0 0 49 49");
    const label = symbol.closest("li") as HTMLElement;
    expect(within(label).getByText("101 · A")).toBeTruthy();
    expect(within(label).getByText("1. Kat")).toBeTruthy();
    expect(label.textContent).not.toMatch(/1944/);
    expect(screen.queryByRole("img", { name: "Zehra Kılıç için bileklik kodu" })).toBeNull();
    expect(traces(client, logged, true)).not.toMatch(CODES);

    /* The missing code is made from the view, and the new labels can be printed alone. */
    click("Eksik kodları üret");
    expect(await screen.findByRole("img", { name: "Zehra Kılıç için bileklik kodu" })).toBeTruthy();
    expect(fake.callsOf("facility_resident_token")).toEqual([{ p_org_patient_id: "p-2", p_renew: false }]);
    fireEvent.click(screen.getByRole("radio", { name: "Yalnızca bu görünümde kodu üretilen sakinler" }));
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("aria-label"))).toEqual(["Zehra Kılıç için bileklik kodu"]);
    click("1 bilekliği yazdır");
    expect(print).toHaveBeenCalledTimes(1);

    /* Label by label: nothing is chosen until the user chooses. */
    fireEvent.click(screen.getByRole("radio", { name: "Seçtiğim sakinler" }));
    expect((screen.getByRole("button", { name: "Yazdırılacak bileklik yok" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Yazdır: Ayten Demir" }));
    expect(screen.getByRole("button", { name: "1 bilekliği yazdır" })).toBeTruthy();
    expect(traces(client, logged, true)).not.toMatch(CODES);
    expect(printCalls()).toHaveLength(1);

    click("Yazdırma görünümünü kapat");
    await waitFor(() => expect(screen.getAllByText("Kodu var")).toHaveLength(2));
    expect(screen.queryByRole("img")).toBeNull();
    await waitFor(() => expect(client.getQueryCache().getAll().some((query) => query.queryKey.includes("wristbandPrint"))).toBe(false));
    expect(traces(client, logged, false)).not.toMatch(CODES);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Bileklikleri yazdır" }));

    /* Nothing was kept: a second opening asks the server again. */
    click("Bileklikleri yazdır");
    await screen.findByRole("img", { name: "Zehra Kılıç için bileklik kodu" });
    expect(printCalls()).toHaveLength(2);
  });

  it("makes a code per row, and replaces one only after saying that the worn wristband stops working", async () => {
    await renderConsole(FACILITY_PATHS.wristbands, "coordinator");
    await screen.findByText("Kodu var");
    click("Kod üret: Zehra Kılıç");
    expect(await screen.findByText("Zehra Kılıç için bileklik kodu üretilsin mi?")).toBeTruthy();
    click("Kodu üret");
    await waitFor(() => expect(fake.callsOf("facility_resident_token")).toEqual([{ p_org_patient_id: "p-2", p_renew: false }]));
    await waitFor(() => expect(screen.getAllByText("Kodu var")).toHaveLength(2));

    click("Kodu yenile: Ayten Demir");
    expect(await screen.findByText(/şu an taktığı bileklik geçersiz olur/)).toBeTruthy();
    expect(fake.callsOf("facility_resident_token")).toHaveLength(1);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Kodu yenile" }));
    await waitFor(() => expect(fake.callsOf("facility_resident_token").at(-1)).toEqual({ p_org_patient_id: "p-1", p_renew: true }));
    expect(printCalls()).toEqual([]);
    expect(document.documentElement.outerHTML).not.toMatch(CODES);
  });

  it("keeps a refusal of the server on the screen and prints nothing without a code", async () => {
    fake.state.rpcs.org_facility_scan_tokens = (args) => ({ facility_id: "f1", resident_scan_required: false, is_truncated: false, items: [{ ...band("2", "Zehra Kılıç", null), token: (args as ScanArgs).p_with_tokens ? "not-a-code" : null }] });
    await renderConsole(FACILITY_PATHS.wristbands);
    await screen.findByText("Kodu yok");
    click("Bileklikleri yazdır");
    expect(await screen.findByText("Bu listede kodu olan sakin yok. Önce eksik kodları üretin.")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
    expect((screen.getByRole("button", { name: "Yazdırılacak bileklik yok" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
