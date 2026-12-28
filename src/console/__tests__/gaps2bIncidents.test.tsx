import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/IncidentsPage.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
const suggestionsApi = await import("../services/facility/incidentSuggestions");
const familyApi = await import("../services/facility/incidentFamily");

const last = (name: string) => fake.callsOf(name).at(-1);
const incident = (over: Record<string, unknown> = {}) => ({ id: "i1", occurred_at: "2026-12-20T09:00:00Z", kind: "fall", severity: "moderate", status: "open", unit_id: "un-1", unit_name: "1. Kat", org_patient_id: "p-1", resident_name: "Ayten Demir", place_code: "room", notified: [], reporter_name: "Selin Akın", source: "console", update_count: 0, ...over });
const incidents = (items: unknown[]) => ({ facility_id: "f1", from: "2026-11-28", to: "2026-12-27", timezone: "Europe/Istanbul", items, next_cursor: null });
const detail = (over: Record<string, unknown> = {}) => ({ ...incident(), place_note: null, description: "Odasında bulunamadı.", action_taken: null, created_at: "2026-12-20T09:05:00Z", closed_at: null, closed_by_name: null, can_close: true, updates: [], ...over });
const suggestion = (over: Record<string, unknown> = {}) => ({ conflict_id: "c1", org_patient_id: "p-1", resident_name: "Ayten Demir", unit_id: "un-1", unit_name: "1. Kat", received_at: new Date(Date.now() - 3_600_000).toISOString(), ...over });
const family = (over: Record<string, unknown> = {}) => ({ facility_enabled: true, resident_on: true, decision: null, decided_at: null, decided_by_name: null, recipient_count: 2, can_decide: true, ...over });
const PREVIEW = "Ayten Demir ile ilgili kurumdan bir bilgilendirme var. Ayrıntı için kurumu arayın.";

const openNew = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Olay kaydet" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Olay kaydet" }));
  await waitFor(() => expect((dialog.getByLabelText("Sakin") as HTMLSelectElement).options.length).toBeGreaterThan(1));
  return dialog;
};
const fill = (dialog: ReturnType<typeof within>, kind: string | null) => {
  fireEvent.change(dialog.getByLabelText("Sakin"), { target: { value: "p-1" } });
  if (kind) fireEvent.change(dialog.getByLabelText("Tür"), { target: { value: kind } });
  fireEvent.change(dialog.getByLabelText("Önem"), { target: { value: "severe" } });
  fireEvent.change(dialog.getByLabelText("Yer"), { target: { value: "room" } });
  fireEvent.change(dialog.getByLabelText("Ne oldu?"), { target: { value: "Kayıt." } });
};

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
  fake.state.rpcs.org_facility_incidents = () => incidents([]);
});
afterEach(cleanup);

describe("the services of §13.3–§13.5", () => {
  it("sends the parameters the server names and reads its answers", async () => {
    fake.state.rpcs.org_incident_suggestions = () => ({ items: [suggestion({ unit_id: null, unit_name: null })] });
    fake.state.rpcs.org_incident_link_conflict = () => ({ status: "linked" });
    fake.state.rpcs.org_incident_suggestion_dismiss = () => ({ status: "dismissed" });
    fake.state.rpcs.org_incident_mark_missing = () => ({ status: "already", resident_status: "missing" });
    fake.state.rpcs.org_incident_family_state = () => family({ decision: "sent", decided_at: "2026-12-20T10:00:00Z", decided_by_name: "Deniz Ak", can_decide: false });
    fake.state.rpcs.org_incident_notify_family = () => ({ status: "no_recipients" });
    fake.state.rpcs.org_incident_skip_family = () => ({ status: "saved" });
    expect(await suggestionsApi.fetchIncidentSuggestions("f1")).toMatchObject({ ok: true, data: [{ conflictId: "c1", orgPatientId: "p-1", residentName: "Ayten Demir", unitId: null, unitName: null }] });
    expect(last("org_incident_suggestions")).toEqual({ p_facility_id: "f1" });
    expect(await suggestionsApi.linkIncidentConflict("i1", "c1")).toEqual({ ok: true, data: true });
    expect(last("org_incident_link_conflict")).toEqual({ p_incident_id: "i1", p_conflict_id: "c1" });
    await suggestionsApi.dismissIncidentSuggestion("c1");
    expect(last("org_incident_suggestion_dismiss")).toEqual({ p_conflict_id: "c1" });
    expect(await suggestionsApi.markIncidentMissing("i1")).toEqual({ ok: true, data: { status: "already", residentStatus: "missing" } });
    expect(last("org_incident_mark_missing")).toEqual({ p_incident_id: "i1" });
    expect(await familyApi.fetchIncidentFamilyState("i1")).toEqual({ ok: true, data: { facilityEnabled: true, residentOn: true, decision: "sent", decidedAt: "2026-12-20T10:00:00Z", decidedByName: "Deniz Ak", recipientCount: 2, canDecide: false, delivery: null, pushedAt: null, pushedCount: null } });
    expect(last("org_incident_family_state")).toEqual({ p_incident_id: "i1" });
    expect(await familyApi.notifyIncidentFamily("i1")).toEqual({ ok: true, data: "no_recipients" });
    expect(last("org_incident_notify_family")).toEqual({ p_incident_id: "i1" });
    await familyApi.skipIncidentFamily("i1");
    expect(last("org_incident_skip_family")).toEqual({ p_incident_id: "i1" });
  });

  it("refuses an answer it cannot read", async () => {
    fake.state.rpcs.org_incident_suggestions = () => ({ items: [{ conflict_id: "c1" }] });
    fake.state.rpcs.org_incident_family_state = () => ({ facility_enabled: "yes" });
    expect((await suggestionsApi.fetchIncidentSuggestions("f1")).ok).toBe(false);
    expect((await familyApi.fetchIncidentFamilyState("i1")).ok).toBe(false);
  });
});

describe("incident suggestions (§13.4)", () => {
  it("draws nothing with no suggestion, on a failure and on a server without the function", async () => {
    fake.state.rpcs.org_incident_suggestions = () => ({ items: [] });
    const empty = await renderConsole(FACILITY_PATHS.incidents);
    expect(await screen.findByText("Bu aralıkta olay kaydı yok.")).toBeTruthy();
    await waitFor(() => expect(fake.callsOf("org_incident_suggestions")).toHaveLength(1));
    expect(screen.queryByText(/olay kaydı önerilir/)).toBeNull();
    empty.unmount();
    fake.state.rpcs.org_incident_suggestions = () => { throw new DbError("NOT_ALLOWED"); };
    const failed = await renderConsole(FACILITY_PATHS.incidents);
    expect(await screen.findByText("Bu aralıkta olay kaydı yok.")).toBeTruthy();
    expect(screen.queryByText(/olay kaydı önerilir/)).toBeNull();
    failed.unmount();
    delete fake.state.rpcs.org_incident_suggestions;
    await renderConsole(FACILITY_PATHS.incidents);
    expect(await screen.findByText("Bu aralıkta olay kaydı yok.")).toBeTruthy();
    expect(screen.queryByText(/olay kaydı önerilir/)).toBeNull();
    expect(screen.getByRole("button", { name: "Olay kaydet" })).toBeTruthy();
  });

  it("opens an empty draft from a suggestion and links the conflict after the save", async () => {
    fake.state.rpcs.org_incident_suggestions = () => ({ items: [suggestion(), suggestion({ conflict_id: "c2", resident_name: "Hasan Kurt", org_patient_id: "p-2" })] });
    fake.state.rpcs.org_incident_save = () => ({ id: "i9" });
    fake.state.rpcs.org_incident_link_conflict = () => ({ status: "linked" });
    fake.state.rpcs.org_incident_detail = () => detail({ id: "i9", kind: "medication_error" });
    await renderConsole(FACILITY_PATHS.incidents);
    expect(await screen.findByText("2 doz çakışması için olay kaydı önerilir.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Önerileri göster" }));
    const row = within((await screen.findByRole("rowheader", { name: "Ayten Demir" })).closest("tr") as HTMLElement);
    expect(row.getByText("1. Kat")).toBeTruthy();
    fireEvent.click(row.getByRole("button", { name: "Taslak aç" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Olay kaydet" }));
    expect(dialog.getByText("Taslak — kaydedilmedi")).toBeTruthy();
    expect((dialog.getByLabelText("Tür") as HTMLSelectElement).value).toBe("medication_error");
    expect((dialog.getByLabelText("Sakin") as HTMLSelectElement).value).toBe("p-1");
    expect((dialog.getByLabelText("Ne oldu?") as HTMLTextAreaElement).value).toBe("");
    expect((dialog.getByLabelText("Önem") as HTMLSelectElement).value).toBe("");
    expect((dialog.getByLabelText("Yer") as HTMLSelectElement).value).toBe("");
    expect(dialog.queryByLabelText("Sakinin durumunu 'Kayıp' yap")).toBeNull();
    expect(fake.callsOf("org_incident_save")).toHaveLength(0);
    fill(dialog, null);
    fireEvent.click(dialog.getByRole("button", { name: "Olayı kaydet" }));
    await waitFor(() => expect(last("org_incident_link_conflict")).toEqual({ p_incident_id: "i9", p_conflict_id: "c1" }));
    expect(last("org_incident_save")).toMatchObject({ p_org_patient_id: "p-1", p_incident: { kind: "medication_error", description: "Kayıt." } });
    await waitFor(() => expect(fake.callsOf("org_incident_suggestions").length).toBe(2));
  });

  it("keeps the incident and the suggestion when the link fails, and says so", async () => {
    fake.state.rpcs.org_incident_suggestions = () => ({ items: [suggestion()] });
    fake.state.rpcs.org_incident_save = () => ({ id: "i9" });
    fake.state.rpcs.org_incident_link_conflict = () => { throw new DbError("NOT_ALLOWED"); };
    fake.state.rpcs.org_incident_detail = () => detail({ id: "i9", kind: "medication_error" });
    await renderConsole(FACILITY_PATHS.incidents);
    fireEvent.click(await screen.findByRole("button", { name: "Önerileri göster" }));
    fireEvent.click(await screen.findByRole("button", { name: "Taslak aç" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Olay kaydet" }));
    fill(dialog, null);
    fireEvent.click(dialog.getByRole("button", { name: "Olayı kaydet" }));
    expect(await screen.findByText("Olay kaydedildi, ancak öneriye bağlanamadı. Öneri listede kaldı.")).toBeTruthy();
    expect(fake.callsOf("org_incident_save")).toHaveLength(1);
    expect(screen.getByText("1 doz çakışması için olay kaydı önerilir.")).toBeTruthy();
    /* Asked again, a demo organization says why instead of offering the same retry line. */
    fake.state.rpcs.org_incident_link_conflict = () => { throw new DbError("ORG_DEMO_READ_ONLY"); };
    const line = screen.getByText("Olay kaydedildi, ancak öneriye bağlanamadı. Öneri listede kaldı.").closest(".pc-notice") as HTMLElement;
    fireEvent.click(within(line).getByRole("button"));
    expect(await screen.findByText("Demo kurumunda değişiklik kaydedilmez.")).toBeTruthy();
    expect(screen.queryByText("Olay kaydedildi, ancak öneriye bağlanamadı. Öneri listede kaldı.")).toBeNull();
  });

  it("dismisses a suggestion with \"Gerek yok\"", async () => {
    fake.state.rpcs.org_incident_suggestions = () => ({ items: [suggestion()] });
    fake.state.rpcs.org_incident_suggestion_dismiss = () => ({ status: "dismissed" });
    await renderConsole(FACILITY_PATHS.incidents);
    fireEvent.click(await screen.findByRole("button", { name: "Önerileri göster" }));
    fireEvent.click(await screen.findByRole("button", { name: "Gerek yok" }));
    await waitFor(() => expect(last("org_incident_suggestion_dismiss")).toEqual({ p_conflict_id: "c1" }));
    await waitFor(() => expect(fake.callsOf("org_incident_suggestions").length).toBe(2));
    expect(fake.callsOf("org_incident_save")).toHaveLength(0);
  });
});

describe("a missing resident (§13.3)", () => {
  it("asks only for the kind \"missing\", unticked, and makes no second call while unticked", async () => {
    fake.state.rpcs.org_incident_save = () => ({ id: "i9" });
    fake.state.rpcs.org_incident_detail = () => detail({ id: "i9", kind: "missing" });
    await renderConsole(FACILITY_PATHS.incidents);
    const dialog = await openNew();
    fill(dialog, "fall");
    expect(dialog.queryByLabelText("Sakinin durumunu 'Kayıp' yap")).toBeNull();
    fireEvent.change(dialog.getByLabelText("Tür"), { target: { value: "missing" } });
    expect((dialog.getByLabelText("Sakinin durumunu 'Kayıp' yap") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(dialog.getByRole("button", { name: "Olayı kaydet" }));
    expect(await screen.findByRole("dialog", { name: /Ayten Demir/ })).toBeTruthy();
    expect(fake.callsOf("org_incident_save")).toHaveLength(1);
    expect(fake.callsOf("org_incident_mark_missing")).toHaveLength(0);
    expect(await screen.findByRole("button", { name: "Durumu Kayıp yap" })).toBeTruthy();
    expect(screen.queryByText("Durum değiştirilemedi. Olay kaydedildi.")).toBeNull();
  });

  it("keeps the incident when the status change fails, and offers it again", async () => {
    let isRefused = true;
    fake.state.rpcs.org_incident_save = () => ({ id: "i9" });
    fake.state.rpcs.org_incident_detail = () => detail({ id: "i9", kind: "missing" });
    fake.state.rpcs.org_incident_mark_missing = () => {
      if (isRefused) throw new DbError("RESIDENT_INVALID_TRANSITION");
      return { status: "ok", resident_status: "missing" };
    };
    await renderConsole(FACILITY_PATHS.incidents);
    const dialog = await openNew();
    fill(dialog, "missing");
    fireEvent.click(dialog.getByLabelText("Sakinin durumunu 'Kayıp' yap"));
    fireEvent.click(dialog.getByRole("button", { name: "Olayı kaydet" }));
    const opened = within(await screen.findByRole("dialog", { name: /Ayten Demir/ }));
    expect(await opened.findByText("Durum değiştirilemedi. Olay kaydedildi.")).toBeTruthy();
    expect(last("org_incident_mark_missing")).toEqual({ p_incident_id: "i9" });
    expect(opened.getByText("Odasında bulunamadı.")).toBeTruthy();
    isRefused = false;
    fireEvent.click(opened.getByRole("button", { name: "Yeniden dene" }));
    expect(await opened.findByText("Sakinin durumu Kayıp yapıldı.")).toBeTruthy();
    expect(fake.callsOf("org_incident_mark_missing")).toHaveLength(2);
  });

  it("asks before changing the status from the detail, and says when it was already so", async () => {
    fake.state.rpcs.org_incident_detail = () => detail({ kind: "missing" });
    fake.state.rpcs.org_incident_mark_missing = () => ({ status: "already", resident_status: "missing" });
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`);
    fireEvent.click(await screen.findByRole("button", { name: "Durumu Kayıp yap" }));
    expect(fake.callsOf("org_incident_mark_missing")).toHaveLength(0);
    const confirm = within(await screen.findByRole("dialog", { name: "Sakinin durumu Kayıp yapılsın mı?" }));
    fireEvent.click(confirm.getByRole("button", { name: "Durumu Kayıp yap" }));
    expect(await screen.findByText("Sakin zaten Kayıp durumunda.")).toBeTruthy();
  });

  it("offers no status change once the incident itself made the resident missing", async () => {
    fake.state.rpcs.org_incident_detail = () => detail({ kind: "missing", updates: [{ id: "u1", kind: "status_missing", body: null, notified: [], actor_name: "Ece Tan", created_at: "2026-12-20T10:00:00Z" }] });
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`);
    expect(await screen.findByText("Sakinin durumu bu olayla Kayıp yapıldı.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Durumu Kayıp yap" })).toBeNull();
  });
});

describe("telling the family (§13.5)", () => {
  beforeEach(() => {
    fake.state.rpcs.org_incident_detail = () => detail();
  });

  it("is not drawn while a switch is off, on a failure, or on a server without the function", async () => {
    fake.state.rpcs.org_incident_family_state = () => family({ resident_on: false });
    const off = await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`);
    expect(await screen.findByText("Odasında bulunamadı.")).toBeTruthy();
    await waitFor(() => expect(fake.callsOf("org_incident_family_state")).toHaveLength(1));
    expect(screen.queryByText("Aile bilgilendirmesi")).toBeNull();
    off.unmount();
    delete fake.state.rpcs.org_incident_family_state;
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`);
    expect(await screen.findByText("Odasında bulunamadı.")).toBeTruthy();
    expect(screen.queryByText("Aile bilgilendirmesi")).toBeNull();
    expect(screen.queryByRole("button", { name: "Aileye bildir" })).toBeNull();
  });

  it("shows the state without buttons to who may not decide", async () => {
    fake.state.rpcs.org_incident_family_state = () => family({ can_decide: false });
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "coordinator");
    expect(await screen.findByText("Aile bilgilendirmesi")).toBeTruthy();
    expect(screen.getByText("Karar verilmedi")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aileye bildir" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Bildirilmeyecek" })).toBeNull();
  });

  it("shows the outgoing text word for word before sending, and no buttons after the decision", async () => {
    let decision: string | null = null;
    fake.state.rpcs.org_incident_family_state = () => family(decision ? { decision, decided_at: "2026-12-20T10:00:00Z", decided_by_name: "Deniz Ak" } : {});
    fake.state.rpcs.org_incident_notify_family = () => { decision = "sent"; return { status: "queued" }; };
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "owner");
    fireEvent.click(await screen.findByRole("button", { name: "Aileye bildir" }));
    const confirm = within(await screen.findByRole("dialog", { name: "Aileye bildirim gönderilsin mi?" }));
    expect(confirm.getByText(PREVIEW)).toBeTruthy();
    expect(confirm.getByText("2 aile üyesine gider.")).toBeTruthy();
    expect(confirm.queryByText(/Düşme|Orta|Oda|Odasında/)).toBeNull();
    expect(fake.callsOf("org_incident_notify_family")).toHaveLength(0);
    fireEvent.click(confirm.getByRole("button", { name: "Aileye bildir" }));
    await waitFor(() => expect(last("org_incident_notify_family")).toEqual({ p_incident_id: "i1" }));
    // The decision asked for the push; nothing says "sent" before the server reports it (review fix O3).
    expect(await screen.findByText("Aile bildirimi istendi")).toBeTruthy();
    expect(screen.queryByText(/Aileye (bildirildi|gönderildi)/)).toBeNull();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Aileye bildir" })).toBeNull());
    expect(screen.queryByRole("button", { name: "Bildirilmeyecek" })).toBeNull();
  });

  it("says what happened to the push: waiting, sent to how many phones, or not sent", async () => {
    const decided = { decision: "sent", decided_at: "2026-12-20T10:00:00Z", decided_by_name: "Deniz Ak", can_decide: false };
    let answer: Record<string, unknown> = { ...decided, delivery: "pending", pushed_at: null, pushed_count: null };
    fake.state.rpcs.org_incident_family_state = () => family(answer);
    const first = await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "owner");
    expect(await screen.findByText("Gönderim bekliyor")).toBeTruthy();
    expect(screen.getByText("Bildirim birkaç dakika içinde gönderilir. Sonuç burada görünür.")).toBeTruthy();
    expect(screen.queryByText(/Aileye gönderildi|Gönderilemedi/)).toBeNull();
    first.unmount();

    answer = { ...decided, delivery: "sent", pushed_at: "2026-12-20T10:03:00Z", pushed_count: 2 };
    const second = await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "owner");
    expect(await screen.findByText("Aileye gönderildi")).toBeTruthy();
    expect(screen.getByText("2 telefona gönderildi")).toBeTruthy();
    expect(screen.queryByText(/Gönderim bekliyor|Gönderilemedi/)).toBeNull();
    second.unmount();

    answer = { ...decided, delivery: "failed", pushed_at: null, pushed_count: null };
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "owner");
    expect(await screen.findByText("Gönderilemedi")).toBeTruthy();
    expect(screen.getByText(/Bildirim hiçbir telefona ulaşmadı\./)).toBeTruthy();
    expect(screen.queryByText(/Aileye gönderildi|Gönderim bekliyor/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Aileye bildir" })).toBeNull();
  });

  it("reads the result of the push and drops a value it does not know", async () => {
    expect(familyApi.parseFamilyState(family({ decision: "sent", delivery: "sent", pushed_at: "2026-12-20T10:03:00Z", pushed_count: 3 }))).toMatchObject({ delivery: "sent", pushedAt: "2026-12-20T10:03:00Z", pushedCount: 3 });
    expect(familyApi.parseFamilyState(family({ decision: "sent", delivery: "delivered", pushed_count: "3" }))).toMatchObject({ delivery: null, pushedAt: null, pushedCount: null });
  });

  it("records that the family will not be told, and says when nobody can receive it", async () => {
    fake.state.rpcs.org_incident_family_state = () => family();
    fake.state.rpcs.org_incident_notify_family = () => ({ status: "no_recipients" });
    fake.state.rpcs.org_incident_skip_family = () => ({ status: "saved" });
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "manager");
    fireEvent.click(await screen.findByRole("button", { name: "Aileye bildir" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Aileye bildirim gönderilsin mi?" })).getByRole("button", { name: "Aileye bildir" }));
    expect(await screen.findByText("Bu sakinin grubunda bildirim alacak aile üyesi yok. Bildirim gönderilmedi.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bildirilmeyecek" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Aileye bildirilmeyecek olarak kaydedilsin mi?" })).getByRole("button", { name: "Bildirilmeyecek" }));
    await waitFor(() => expect(last("org_incident_skip_family")).toEqual({ p_incident_id: "i1" }));
  });
});
