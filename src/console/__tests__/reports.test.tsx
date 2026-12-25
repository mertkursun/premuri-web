import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countedDays, factGroups, pendingDoses, reportMonths, summaryLine, SUMMARY_COLUMNS } from "../lib/reports/model";
import { parseMonthReport } from "../services/reports";
import type { MonthReport } from "../types/org";
import { captureDownloads } from "./downloads";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
let isPdfBroken = false;
const make = async (kind: string, props: Record<string, unknown>) => {
  if (isPdfBroken) throw new Error("WebAssembly blocked");
  made.push({ kind, props });
  return new Blob(["pdf"]);
};
const made: { kind: string; props: Record<string, unknown> }[] = [];
vi.mock("../reports/renderPdf", () => ({
  patientPdf: (props: Record<string, unknown>) => make("patient", props),
  orgPdf: (props: Record<string, unknown>) => make("org", props),
}));
const { renderConsole, click } = await import("./renderConsole");

const row = (over: Record<string, unknown> = {}) => ({
  group_id: "g-1", org_patient_id: "p-1", patient_display_name: "Hatice Yıldırım", external_ref: "SE-1", month: "2026-11-01", doses_planned: 180, doses_given: 171, doses_declined: 4, doses_missed_estimated: 5,
  checkin_days: 29, sos_count: 1, escalation_count: 2, visit_count: 22, visit_minutes: 5160, shifts_planned: 23, shifts_with_visit: 22, ...over,
});
const report = (over: Record<string, unknown> = {}) => parseMonthReport(row(over)) as MonthReport;
/** The mobile status report's rule (apps/premuri/lib/doctorReport/adherence.ts › missedDoses), repeated here as the reference. */
const mobileMissed = (planned: number, given: number, declined: number): number => Math.max(0, planned - given - declined);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T08:00:00Z") });
  made.length = 0;
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_report_data = () => row();
  fake.state.rpcs.console_org_summary = () => ({ month: "2026-11-01", rows: [row(), row({ group_id: "g-2", patient_display_name: "+Nermin", external_ref: null })] });
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım"), patientRow("3", "Ali Rıza Şen", { status: "pending_consent" })];
  fake.state.tables.org_group_consents = [consentRow("1")];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("report model", () => {
  it.each([[180, 171, 4], [30, 30, 0], [30, 0, 30], [30, 0, 0], [10, 12, 0]])("counts a closed month as the mobile report does (%i planned, %i given, %i declined)", (planned, given, declined) => {
    const missed = mobileMissed(planned, given, declined);
    const counts = { dosesPlanned: planned, dosesGiven: given, dosesDeclined: declined, dosesMissed: missed };
    expect(pendingDoses(counts)).toBe(0);
    if (given + declined <= planned) expect(given + declined + missed).toBe(planned);
  });
  it("keeps doses that are not due yet apart from missed ones", () => {
    expect(pendingDoses({ dosesPlanned: 60, dosesGiven: 40, dosesDeclined: 2, dosesMissed: 3 })).toBe(15);
  });
  it("shows declined on its own line, names the estimate and holds no percentage", () => {
    const words = { t: (key: string, values?: Record<string, unknown>) => `${key}${values ? JSON.stringify(values) : ""}`, number: String, duration: (ms: number) => `${ms / 60_000}m` };
    const facts = factGroups(report(), 30, words).flatMap((group) => group.facts);
    expect(facts.slice(0, 4).map((fact) => [fact.id, fact.value])).toEqual([["planned", "180"], ["given", "171"], ["declined", "4"], ["missed", "5"]]);
    expect(facts.some((fact) => fact.id === "pending" || fact.value.includes("%"))).toBe(false);
    expect(facts.find((fact) => fact.id === "visitTime")?.value).toBe("5160m");
  });
  it("offers twelve months and counts days", () => {
    expect(reportMonths("2026-01-31").slice(0, 3)).toEqual(["2026-01-01", "2025-12-01", "2025-11-01"]);
    expect([countedDays("2026-02-01", "2026-12-23"), countedDays("2026-12-01", "2026-12-23"), countedDays("2024-02-01", "2026-12-23")]).toEqual([28, 23, 29]);
  });
  it("refuses a row with a missing count instead of showing zero", () => {
    expect(parseMonthReport(row({ doses_declined: null }))).toBeNull();
    expect(parseMonthReport(row({ visit_minutes: "5160" }))?.visitMinutes).toBe(5160);
    expect(summaryLine(report())).toHaveLength(SUMMARY_COLUMNS.length);
  });
});

describe("patient status report", () => {
  it("reads the numbers once per click, shows them, then makes the PDF from the same data", async () => {
    const downloads = captureDownloads();
    await renderConsole("/console/reports?patient=g-1");
    await screen.findByRole("heading", { name: "Hasta aylık durum raporu" });
    expect(fake.callsOf("console_report_data")).toEqual([]);
    click("Durum raporu oluştur");
    expect(await screen.findByRole("heading", { name: "Durum raporu · Hatice Yıldırım" })).toBeTruthy();
    expect(fake.callsOf("console_report_data")).toEqual([{ p_group_id: "g-1", p_month: "2026-11-01", p_format: "pdf" }]);
    expect(screen.getByText("Kaçırıldı (tahmini)").nextSibling?.textContent).toBe("5");
    expect(screen.getByText("29 / 30 gün")).toBeTruthy();
    click("PDF indir");
    await waitFor(() => expect(downloads.files.map((file) => file.name)).toEqual(["durum-raporu-hatice-yildirim-2026-11.pdf"]));
    expect(made[0]?.props).toMatchObject({ patient: "Hatice Yıldırım", title: "Durum raporu", orgName: "Sarmaşık Evde Bakım", locale: "tr" });
    expect(fake.callsOf("console_report_data")).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/doktor raporu/i);
  });

  it("closes patients without consent and wants a patient", async () => {
    await renderConsole("/console/reports?patient=g-3");
    const select = await screen.findByLabelText<HTMLSelectElement>("Hasta");
    expect(select.value).toBe("");
    expect([...select.options].find((option) => option.text === "Ali Rıza Şen · Rıza bekliyor")?.disabled).toBe(true);
    click("Durum raporu oluştur");
    expect(screen.getByText("Bir hasta seçin.")).toBeTruthy();
    expect(fake.callsOf("console_report_data")).toEqual([]);
  });

  it("explains a consent that was withdrawn meanwhile and clears an old preview", async () => {
    await renderConsole("/console/reports?patient=g-1");
    await screen.findByLabelText("Hasta");
    click("Durum raporu oluştur");
    await screen.findByRole("heading", { name: /^Durum raporu · Hatice/ });
    fake.state.rpcs.console_report_data = () => {
      throw new DbError("ORG_CONSENT_REQUIRED");
    };
    click("Durum raporu oluştur");
    expect(await screen.findByText(/rızası henüz yok/)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /^Durum raporu · Hatice/ })).toBeNull();
  });
});

describe("organization summary", () => {
  it("downloads a CSV through the RPC that writes its audit row", async () => {
    const downloads = captureDownloads();
    await renderConsole("/console/reports");
    await screen.findByRole("heading", { name: "Kurum özeti" });
    click("CSV indir");
    fireEvent.click(screen.getByLabelText("Virgül (,)"));
    click("İndir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(fake.callsOf("console_org_summary")).toEqual([{ p_org_id: "o1", p_month: "2026-11-01", p_format: "csv" }]);
    expect(await downloads.read()).toContain("'+Nermin,,180,171,4,5,29,1,2,22,5160,23,22");
  });

  it("makes a PDF, and says so when no group has consent", async () => {
    captureDownloads();
    await renderConsole("/console/reports");
    await screen.findByRole("heading", { name: "Kurum özeti" });
    click("PDF oluştur");
    await waitFor(() => expect(made[0]).toMatchObject({ kind: "org", props: { meta: "Kasım 2026 · 2 hasta" } }));
    fake.state.rpcs.console_org_summary = () => ({ month: "2026-11-01", rows: [] });
    fireEvent.click(await screen.findByRole("button", { name: "PDF oluştur" }));
    expect(await screen.findByText(/raporlanacak hasta yok/)).toBeTruthy();
    expect(made).toHaveLength(1);
  });
});

describe("a PDF that cannot be made", () => {
  /** What stands on the paper: the one section marked while the print dialog is open. */
  const capturePrint = () => {
    const printed: string[] = [];
    window.print = () => {
      printed.push([...document.querySelectorAll("[data-printing]")].map((node) => node.textContent).join("|"));
      window.dispatchEvent(new Event("afterprint"));
    };
    return printed;
  };
  beforeEach(() => {
    isPdfBroken = true;
  });
  afterEach(() => {
    isPdfBroken = false;
  });

  it("offers the patient report's print view and reads nothing twice", async () => {
    const downloads = captureDownloads();
    const printed = capturePrint();
    await renderConsole("/console/reports?patient=g-1");
    await screen.findByLabelText("Hasta");
    click("Durum raporu oluştur");
    await screen.findByRole("heading", { name: /^Durum raporu · Hatice/ });
    click("PDF indir");
    const alert = (await screen.findByText(/PDF oluşturulamadı/)).closest<HTMLElement>(".pc-notice");
    expect(alert?.textContent).toMatch(/denetim kaydına yazıldı/);
    fireEvent.click(within(alert as HTMLElement).getByRole("button", { name: "Yazdır" }));
    expect(printed[0]).toMatch(/Hatice Yıldırım/);
    expect(document.querySelector("[data-printing]")).toBeNull();
    expect(downloads.files).toEqual([]);
    expect(fake.callsOf("console_report_data")).toHaveLength(1);
  });

  it("shows the organization summary as a printable table", async () => {
    const downloads = captureDownloads();
    const printed = capturePrint();
    await renderConsole("/console/reports");
    await screen.findByRole("heading", { name: "Kurum özeti" });
    click("PDF oluştur");
    const table = await screen.findByRole("table");
    expect(within(table).getByText("Hatice Yıldırım")).toBeTruthy();
    click("Yazdır");
    expect(printed[0]).toMatch(/Kasım 2026 · 2 hasta/);
    expect(downloads.files).toEqual([]);
    expect(fake.callsOf("console_org_summary")).toHaveLength(1);
    isPdfBroken = false;
    click("PDF oluştur");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(screen.queryByRole("table")).toBeNull();
  });
});
