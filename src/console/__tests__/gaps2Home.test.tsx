import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConsoleRole, OrgVisit } from "../types/org";
import { createFake, DbError } from "./fakeSupabase";
import { membership } from "./fixtures";
import { consentRow, memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { default: i18n } = await import("../../i18n");
const { AuthContext, SIGNED_OUT } = await import("../auth/authContext");
const { EMPTY_ORG_STATE, OrgContext } = await import("../auth/orgContext");
const { VisitTaskEditor } = await import("../components/visits/VisitTaskEditor");
const { VisitTaskMarks } = await import("../components/visits/VisitTaskMarks");

const last = (name: string) => fake.callsOf(name).at(-1);
/** One component inside the console's providers, for a role. */
async function renderAs(node: ReactNode, role: ConsoleRole = "owner") {
  await i18n.changeLanguage("tr");
  const selected = membership({ role });
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me" }}>
        <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", memberships: [selected], selected, selectedOrgId: selected.orgId }}>{node}</OrgContext>
      </AuthContext>
    </QueryClientProvider>,
  );
}
const tasks = (items: unknown[]) => ({ org_patient_id: "p-1", items });
const statement = (rows: unknown[] = [{ org_patient_id: "p-1", group_id: "g-1", patient_display_name: "Hatice Yıldırım", external_ref: "SE-1", visit_count: 1, visit_minutes: 90, auto_closed_count: 0, corrected_count: 1, visits: [{ visit_id: "v1", day: "2026-12-03", check_in_at: "2026-12-03T06:00:00Z", check_out_at: "2026-12-03T07:30:00Z", minutes: 90, caregiver_name: "Selin Akın", status: "completed", is_corrected: true }] }]) => ({ month: "2026-12-01", timezone: "Europe/Istanbul", generated_at: "2026-12-23T08:00:00Z", is_truncated: false, totals: { patients: rows.length, visit_count: rows.length, visit_minutes: 90 * rows.length, auto_closed_count: 0 }, rows });
const route = (caregivers: unknown[]) => ({ day: "2026-12-23", timezone: "Europe/Istanbul", caregivers });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T08:00:00Z") });
  fake = createFake();
  const { tables, rpcs } = fake.state;
  rpcs.console_group_overview_page = () => [];
  tables.org_members = [memberRow("selin", "caregiver"), memberRow("me", "owner")];
  tables.member_profiles = [{ id: "u-selin", full_name: "Selin Akın" }];
  tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
  tables.org_group_consents = [consentRow("1")];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("visit task template of a patient", () => {
  it("lists the tasks, adds one at the end and archives one", async () => {
    fake.state.rpcs.org_visit_tasks = () => tasks([{ id: "t1", title: "Tansiyon ölç", sort: 0, is_active: true }, { id: "t2", title: "Yürüyüş", sort: 1, is_active: true }, { id: "t3", title: "Eski görev", sort: 2, is_active: false }]);
    fake.state.rpcs.org_visit_task_save = () => ({ status: "saved", id: "t4", is_new: true });
    fake.state.rpcs.org_visit_task_archive = () => ({ status: "archived" });
    await renderAs(<VisitTaskEditor orgPatientId="p-1" />, "coordinator");
    expect(await screen.findByText("Tansiyon ölç")).toBeTruthy();
    expect(screen.queryByText("Eski görev")).toBeNull();
    fireEvent.change(screen.getByLabelText("Yeni görev"), { target: { value: " İlaç kutusunu kontrol et " } });
    fireEvent.click(screen.getByRole("button", { name: "Görev ekle" }));
    await waitFor(() => expect(last("org_visit_task_save")).toEqual({ p_org_patient_id: "p-1", p_task_id: null, p_title: "İlaç kutusunu kontrol et", p_sort: 2 }));
    fireEvent.click(screen.getByRole("button", { name: "Yürüyüş görevini arşivle" }));
    expect(fake.callsOf("org_visit_task_archive")).toEqual([]);
    fireEvent.click(await screen.findByRole("button", { name: "Görevi arşivle" }));
    await waitFor(() => expect(last("org_visit_task_archive")).toEqual({ p_task_id: "t2" }));
  });

  it("asks before archiving and archives nothing when the dialog is left", async () => {
    fake.state.rpcs.org_visit_tasks = () => tasks([{ id: "t1", title: "Tansiyon ölç", sort: 0, is_active: true }]);
    fake.state.rpcs.org_visit_task_archive = () => ({ status: "archived" });
    await renderAs(<VisitTaskEditor orgPatientId="p-1" />, "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Tansiyon ölç görevini arşivle" }));
    expect(await screen.findByText("“Tansiyon ölç” görevi arşivlensin mi?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    await waitFor(() => expect(screen.queryByText("“Tansiyon ölç” görevi arşivlensin mi?")).toBeNull());
    expect(fake.callsOf("org_visit_task_archive")).toEqual([]);
  });

  it("renames a task in place: the same id and position, the trimmed new name", async () => {
    fake.state.rpcs.org_visit_tasks = () => tasks([{ id: "t1", title: "Tansiyon ölç", sort: 0, is_active: true }, { id: "t2", title: "Yürüyüş", sort: 1, is_active: true }]);
    fake.state.rpcs.org_visit_task_save = () => ({ status: "saved", id: "t2", is_new: false });
    await renderAs(<VisitTaskEditor orgPatientId="p-1" />, "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Yürüyüş görevinin adını düzenle" }));
    const field = await screen.findByLabelText("Görev adı");
    expect((field as HTMLInputElement).value).toBe("Yürüyüş");
    fireEvent.change(field, { target: { value: "  " } });
    expect((screen.getByRole("button", { name: "Adı kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field, { target: { value: " Kısa yürüyüş " } });
    fireEvent.click(screen.getByRole("button", { name: "Adı kaydet" }));
    await waitFor(() => expect(last("org_visit_task_save")).toEqual({ p_org_patient_id: "p-1", p_task_id: "t2", p_title: "Kısa yürüyüş", p_sort: 1 }));
    await waitFor(() => expect(screen.queryByLabelText("Görev adı")).toBeNull());
  });

  it("moves a task up by trading places with its neighbour", async () => {
    fake.state.rpcs.org_visit_tasks = () => tasks([{ id: "t1", title: "Tansiyon ölç", sort: 0, is_active: true }, { id: "t2", title: "Yürüyüş", sort: 1, is_active: true }]);
    fake.state.rpcs.org_visit_task_save = () => ({ status: "saved", id: "t", is_new: false });
    await renderAs(<VisitTaskEditor orgPatientId="p-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Yürüyüş görevini yukarı taşı" }));
    await waitFor(() => expect(fake.callsOf("org_visit_task_save")).toEqual([{ p_org_patient_id: "p-1", p_task_id: "t2", p_title: "Yürüyüş", p_sort: 0 }, { p_org_patient_id: "p-1", p_task_id: "t1", p_title: "Tansiyon ölç", p_sort: 1 }]));
    expect((screen.getByRole("button", { name: "Tansiyon ölç görevini yukarı taşı" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says when there is none, is not drawn for a facility resident or on a server without it, and shows other errors", async () => {
    fake.state.rpcs.org_visit_tasks = () => tasks([]);
    const empty = await renderAs(<VisitTaskEditor orgPatientId="p-1" />);
    expect(await screen.findByText("Bu hasta için ziyaret görevi tanımlanmadı.")).toBeTruthy();
    empty.unmount();
    fake.state.rpcs.org_visit_tasks = () => { throw new DbError("NOT_FOUND"); };
    const resident = await renderAs(<VisitTaskEditor orgPatientId="p-1" />);
    await waitFor(() => expect(fake.callsOf("org_visit_tasks").length).toBe(2));
    await waitFor(() => expect(resident.container.textContent).toBe(""));
    resident.unmount();
    delete fake.state.rpcs.org_visit_tasks;
    const missing = await renderAs(<VisitTaskEditor orgPatientId="p-1" />);
    await waitFor(() => expect(fake.callsOf("org_visit_tasks").length).toBe(3));
    await waitFor(() => expect(missing.container.textContent).toBe(""));
    missing.unmount();
    fake.state.rpcs.org_visit_tasks = () => { throw new DbError("ORG_CONSENT_REQUIRED"); };
    await renderAs(<VisitTaskEditor orgPatientId="p-1" />);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("task marks of a visit", () => {
  const visit = { id: "v1", patientName: "Hatice Yıldırım", checkInAt: "2026-12-22T06:00:00Z" } as OrgVisit;
  it("counts what was done and names why a task was skipped", async () => {
    fake.state.rpcs.org_visit_task_marks = () => ({ visit_id: "v1", items: [{ template_id: "t1", title: "Tansiyon ölç", status: "done", skip_reason_code: null, marked_at: "2026-12-22T06:10:00Z" }, { template_id: "t2", title: "Yürüyüş", status: "skipped", skip_reason_code: "refused", marked_at: "2026-12-22T06:20:00Z" }], unmarked: [{ template_id: "t3", title: "Banyo" }] });
    await renderAs(<VisitTaskMarks visit={visit} onClose={() => undefined} />, "coordinator");
    expect(await screen.findByText("1 / 3 yapıldı")).toBeTruthy();
    expect(screen.getByText("Atlandı: Hasta istemedi")).toBeTruthy();
    expect(screen.getByText("İşaretlenmedi")).toBeTruthy();
    expect(last("org_visit_task_marks")).toEqual({ p_visit_id: "v1" });
  });

  it("says when the visit had no task, and when the feature is not there", async () => {
    fake.state.rpcs.org_visit_task_marks = () => ({ visit_id: "v1", items: [], unmarked: [] });
    const none = await renderAs(<VisitTaskMarks visit={visit} onClose={() => undefined} />);
    expect(await screen.findByText("Bu ziyarette işaretlenecek görev yoktu.")).toBeTruthy();
    none.unmount();
    delete fake.state.rpcs.org_visit_task_marks;
    await renderAs(<VisitTaskMarks visit={visit} onClose={() => undefined} />);
    expect(await screen.findByText("Ziyaret görevleri henüz bu kurumda açılmadı.")).toBeTruthy();
  });
});

describe("monthly service statement on /console/reports", () => {
  it("is drawn for owner and manager only", async () => {
    const coordinator = await renderConsole("/console/reports", "coordinator");
    expect(await screen.findByRole("button", { name: "Durum raporu oluştur" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Aylık hizmet dökümü" })).toBeNull();
    coordinator.unmount();
    await renderConsole("/console/reports", "manager");
    expect(await screen.findByRole("heading", { name: "Aylık hizmet dökümü" })).toBeTruthy();
    expect(fake.callsOf("console_service_statement")).toHaveLength(0);
  });

  it("asks the statement from the button and shows it with the note and the corrected mark", async () => {
    fake.state.rpcs.console_service_statement = () => statement();
    await renderConsole("/console/reports", "owner");
    const card = within((await screen.findByRole("heading", { name: "Aylık hizmet dökümü" })).closest("section") as HTMLElement);
    fireEvent.change(card.getByLabelText("Kapsam"), { target: { value: "g-1" } });
    fireEvent.click(card.getByRole("button", { name: "Yazdır / PDF" }));
    const paper = within((await screen.findByRole("heading", { name: "Hizmet dökümü, Aralık 2026" })).closest("section") as HTMLElement);
    expect(last("console_service_statement")).toEqual({ p_org_id: "o1", p_month: "2026-12-01", p_format: "pdf", p_group_id: "g-1" });
    expect(paper.getByText("Süreler uygulama giriş-çıkış kayıtlarına dayanır; düzeltilmiş kayıtlar işaretlidir.")).toBeTruthy();
    expect(paper.getByText("Tamamlandı · Düzeltildi")).toBeTruthy();
    expect(paper.getAllByText("1 sa 30 dk").length).toBeGreaterThan(0);
  });

  it("says when the month has no visit, and shows a refusal", async () => {
    fake.state.rpcs.console_service_statement = () => statement([]);
    await renderConsole("/console/reports", "owner");
    const card = within((await screen.findByRole("heading", { name: "Aylık hizmet dökümü" })).closest("section") as HTMLElement);
    fireEvent.click(card.getByRole("button", { name: "Yazdır / PDF" }));
    expect(await screen.findByText("Bu ayda tamamlanan ziyaret yok.")).toBeTruthy();
    fake.state.rpcs.console_service_statement = () => { throw new DbError("NOT_ALLOWED"); };
    fireEvent.click(card.getByRole("button", { name: "Yazdır / PDF" }));
    await waitFor(() => expect(card.getByRole("alert")).toBeTruthy());
  });
});

describe("day route on /console/schedule?view=route", () => {
  it("lists each carer's stops in order with the distance band, and a tight transition", async () => {
    fake.state.rpcs.console_day_route = () => route([{ user_id: "u-selin", name: "Selin Akın", stops: [
      { shift_id: "s1", group_id: "g-1", patient_display_name: "Hatice Yıldırım", area_label: "Kadıköy", starts_at: "2026-12-23T06:00:00Z", ends_at: "2026-12-23T08:00:00Z", has_geo: true, leg: null },
      { shift_id: "s2", group_id: "g-2", patient_display_name: "Nermin Çelik", area_label: null, starts_at: "2026-12-23T08:10:00Z", ends_at: "2026-12-23T10:00:00Z", has_geo: false, leg: { km_band: "5_10", gap_minutes: 10, is_tight: true } },
    ] }]);
    await renderConsole("/console/schedule?view=route", "coordinator");
    const carer = within(await screen.findByRole("region", { name: "Selin Akın" }));
    expect(carer.getAllByRole("listitem").map((item) => item.querySelector("strong")?.textContent)).toEqual(["Hatice Yıldırım", "Nermin Çelik"]);
    const leg = carer.getByText("5–10 km · arada 10 dk · Geçiş süresi dar");
    expect(leg.hasAttribute("data-tight")).toBe(true);
    expect(carer.getByText("Adres konumu yok")).toBeTruthy();
    expect(last("console_day_route")).toEqual({ p_org_id: "o1", p_day: "2026-12-23", p_caregiver_user_id: null });
    expect(document.querySelector("canvas, iframe, img[src*='map']")).toBeNull();
  });

  it("says when the day is empty, shows an error with a retry, and leads back to the week", async () => {
    fake.state.rpcs.console_day_route = () => route([]);
    const view = await renderConsole("/console/schedule?view=route");
    expect(await screen.findByText("Bu gün için planlı ziyaret yok.")).toBeTruthy();
    view.unmount();
    fake.state.rpcs.console_day_route = () => { throw new DbError("NOT_ALLOWED"); };
    await renderConsole("/console/schedule?view=route");
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Haftalık plana dön" }));
    expect(await screen.findByRole("button", { name: "Günlük rota" })).toBeTruthy();
    expect(window.location.search).toBe("");
  });
});
