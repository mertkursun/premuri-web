import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");

const choose = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
});
afterEach(cleanup);

describe("order and dose permission of a panel user", () => {
  const open = async (memberId: string) => renderConsole(`/console/staff/${memberId}`);
  const section = () => screen.findByRole("region", { name: "İstem ve doz yetkisi" });

  it("grants the order permission to a coordinator after a confirmation, keeping the other four as they were", async () => {
    fake.state.rpcs.org_staff_set_capabilities = () => null;
    await open("m-ece");
    fireEvent.click(within(await section()).getByRole("button", { name: "Yetkiyi değiştir" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getAllByRole("switch")).toHaveLength(2);
    fireEvent.click(dialog.getByRole("switch", { name: "İlaç talimatını düzenleyebilir" }));
    click("Devam et");
    expect(fake.callsOf("org_staff_set_capabilities")).toEqual([]);
    click("Yetkinlikleri kaydet");
    await waitFor(() => expect(fake.callsOf("org_staff_set_capabilities")).toEqual([{ p_member_id: "m-ece", p_capabilities: { can_administer_meds: false, can_witness_controlled: false, can_edit_orders: true, can_approve_care_plan: false, can_lead_shift: false } }]));
  });

  it("is not on the page of a caregiver", async () => {
    await open("m-selin");
    await screen.findByRole("heading", { name: "Rol" }).catch(() => undefined);
    await waitFor(() => expect(fake.state.reads).toContain("organizations"));
    expect(screen.queryByRole("region", { name: "İstem ve doz yetkisi" })).toBeNull();
  });
});

const item = (over: Record<string, unknown> = {}) => ({
  medication_id: "med-4", resident_name: "Ayten Demir", unit_id: "un-1", unit_name: "1. Kat", room_name: "101", bed_label: "A", name: "Tramadol", dosage: "50 mg", indication: "Ağrı", current_quantity: 12,
  prn_min_interval_min: 240, prn_max_per_day: 3, last_given_at: null, given_today: 0, pending: null, ...over,
});
const answer = (over: Record<string, unknown> = {}) => ({ facility_id: "f1", can_record: true, is_scan_required: false, items: [item()], witnesses: [{ user_id: "u-burak", display_name: "Burak Er", unit_name: "1. Kat" }], ...over });

describe("controlled as-needed dose from the console", () => {
  beforeEach(() => {
    fake.state.rpcs.org_facility_controlled_meds = () => ({ facility_id: "f1", is_truncated: false, items: [] });
    fake.state.rpcs.org_facility_controlled_prn = () => answer();
  });
  const openDialog = async () => {
    await renderConsole(FACILITY_PATHS.controlled);
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir · Tramadol: doz kaydet" }));
    choose("Neden", "pain");
    choose("Tanık", "u-burak");
  };

  it("records it with a witness and says the witness has to confirm", async () => {
    fake.state.rpcs.facility_console_give_prn = () => ({ status: "given", log_id: "l1" });
    await openDialog();
    click("Dozu kaydet");
    await screen.findByText(/Burak Er 10 dakika içinde/);
    const [args] = fake.callsOf("facility_console_give_prn") as Record<string, unknown>[];
    expect(args).toMatchObject({ p_medication_id: "med-4", p_reason_code: "pain", p_witness_user_id: "u-burak", p_note: null, p_confirm_over_limit: false });
    expect(String(args?.p_client_id)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("asks before going over a limit, and sends the same submission id again", async () => {
    fake.state.rpcs.facility_console_give_prn = ({ p_confirm_over_limit }) => (p_confirm_over_limit ? { status: "given" } : { status: "limit", kind: "interval", next_at: "2026-12-28T12:00:00Z" });
    await openDialog();
    click("Dozu kaydet");
    fireEvent.click(await screen.findByRole("button", { name: "Sınıra rağmen kaydet" }));
    await screen.findByText(/10 dakika içinde/);
    const calls = fake.callsOf("facility_console_give_prn") as Record<string, unknown>[];
    expect(calls).toHaveLength(2);
    expect(calls[1]?.p_client_id).toBe(calls[0]?.p_client_id);
  });

  it("shows the server's refusal", async () => {
    fake.state.rpcs.facility_console_give_prn = () => { throw new DbError("WITNESS_INVALID"); };
    await openDialog();
    click("Dozu kaydet");
    expect(await screen.findByRole("alert")).toBeTruthy();
  });

  it.each([
    [{ can_record: false }, /İlaç uygulayabilir/],
    [{ is_scan_required: true }, /bileklik okutma/],
  ])("offers no record button with %o and says why", async (over, why) => {
    fake.state.rpcs.org_facility_controlled_prn = () => answer(over);
    await renderConsole(FACILITY_PATHS.controlled);
    expect(await screen.findByText(why)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /doz kaydet/ })).toBeNull();
  });
});
