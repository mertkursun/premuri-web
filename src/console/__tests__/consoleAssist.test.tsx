import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchGuide, toEntries } from "../lib/assist/guide";
import { HELP_SECTIONS } from "../lib/assist/helpIndex";
import { periodRange, questionGroups, recordsLink } from "../lib/assist/questions";
import { parseGuide } from "../lib/assist/markdown";
import { aiState } from "./consoleAiData";
import { createFake } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const click = (element: HTMLElement) => fireEvent.click(element);

const SCOPES = { today: "2026-12-28", facility_mode: false, facilities: [], units: [], teams: [{ id: "t1", name: "Kadıköy" }], areas: ["Moda"] };
const release = (over: Record<string, unknown> = {}) => {
  fake.state.rpcs.console_ai_state = () => aiState({ features: ["ask", "ask_free", "help"], ...over });
  fake.state.rpcs.console_metric_scopes = () => SCOPES;
  fake.state.rpcs.console_metric = () => ({ metric: "visits_missed", kind: "range", from: "2026-12-01", to: "2026-12-28", value: 7, total: null, breakdown: [] });
};
const open = async () => {
  await renderConsole("/console");
  fireEvent.click(await screen.findByRole("button", { name: "Yardımcı" }));
  return screen.findByRole("dialog", { name: "Yardımcı" });
};

beforeEach(() => {
  fake = createFake();
});
afterEach(cleanup);

describe("assistant entry", () => {
  it("draws nothing without the feature, and nothing for ask while the server has no metric functions", async () => {
    fake.state.rpcs.console_ai_state = () => aiState({ features: ["briefing"] });
    await renderConsole("/console");
    await waitFor(() => expect(fake.callsOf("console_ai_state")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Yardımcı" })).toBeNull();
    cleanup();
    fake = createFake();
    fake.state.rpcs.console_ai_state = () => aiState({ features: ["ask"] });
    await renderConsole("/console");
    await waitFor(() => expect(fake.callsOf("console_metric_scopes")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Yardımcı" })).toBeNull();
  });

  it("counts a prepared question from SQL and links the records", async () => {
    release();
    const panel = await open();
    click(await within(panel).findByRole("button", { name: "Kaç ziyaret kaçtı?" }));
    expect(await within(panel).findByText("7 ziyaret kaçtı.")).toBeTruthy();
    expect(fake.callsOf("console_metric")[0]).toMatchObject({ p_metric: "visits_missed", p_from: "2026-12-01", p_to: "2026-12-28", p_scope: { home_only: true } });
    expect(within(panel).getByRole("link", { name: "Uyarılar sayfasında aç" })).toBeTruthy();
    /* The page takes no period: the card says it does not show the counted set. */
    expect(within(panel).getByText(/bu sayıya göre süzülmez/)).toBeTruthy();
    expect(within(panel).getByText(/yapay zekâ sağlayıcısına \(Groq, ABD\) gönderilir/)).toBeTruthy();
  });

  it("offers the prepared questions without the typed one until that is released too", async () => {
    release({ features: ["ask"] });
    const panel = await open();
    expect(await within(panel).findByRole("button", { name: "Kaç ziyaret kaçtı?" })).toBeTruthy();
    expect(within(panel).queryByRole("textbox")).toBeNull();
    expect(within(panel).queryByText(/yapay zekâ sağlayıcısına/)).toBeNull();
  });

  it("says in the permission dialog that the typed question is sent, names removed", async () => {
    release();
    fake.state.tables.user_consents = [];
    const panel = await open();
    click(within(panel).getByRole("button", { name: "Sayı sor" }));
    fireEvent.change(await within(panel).findByRole("textbox"), { target: { value: "kaç uyarı" } });
    click(within(panel).getByRole("button", { name: "Sor" }));
    const consent = await screen.findByRole("dialog", { name: "Yardımcı için yapay zekâ izni" });
    expect(within(consent).getByText(/türü ve sayısı.*yazdığınız soru.*adlar.*silinerek/)).toBeTruthy();
  });

  it("shows the demo the prepared questions and the guide, without any free question", async () => {
    release({ demo: true, ai: "ORG_DEMO_READ_ONLY" });
    const panel = await open();
    await within(panel).findByRole("button", { name: "Kaç ziyaret kaçtı?" });
    expect(within(panel).queryByRole("textbox")).toBeNull();
    click(within(panel).getByRole("button", { name: "Kurulum yardımı" }));
    const search = await within(panel).findByRole("searchbox");
    fireEvent.change(search, { target: { value: "bakıcı atama" } });
    expect(await within(panel).findByText(/bölüm bulundu/)).toBeTruthy();
    expect(within(panel).queryByRole("button", { name: "Bu soruyu yanıtla" })).toBeNull();
  });

  it("asks permission before a typed question and says what it could not answer", async () => {
    release();
    fake.state.tables.user_consents = [];
    fake.state.invoke = async () => ({ data: { status: "unsupported", reason: "question", used: 1, limit: 200 }, error: null });
    fake.state.rpcs.grant_user_consent = () => null;
    const panel = await open();
    /* The pane is remembered for the session: the test before left it on the guide. */
    click(within(panel).getByRole("button", { name: "Sayı sor" }));
    fireEvent.change(await within(panel).findByRole("textbox"), { target: { value: "hava nasıl" } });
    click(within(panel).getByRole("button", { name: "Sor" }));
    const consent = await screen.findByRole("dialog", { name: "Yardımcı için yapay zekâ izni" });
    expect(fake.callsOf("org-console-ai")).toHaveLength(0);
    click(within(consent).getByRole("button", { name: "İzin ver ve sor" }));
    expect(await within(panel).findByText(/Bunu yanıtlayamıyorum/)).toBeTruthy();
  });
});

describe("a facility that cannot be read, and a coordinator", () => {
  it("shows an error instead of the care-centre questions when a facility's kind is unreadable", async () => {
    release();
    fake.state.rpcs.console_metric_scopes = () => ({ ...SCOPES, facility_mode: true, facilities: [{ id: "f1", name: "Çınar" }] });
    const panel = await open();
    click(within(panel).getByRole("button", { name: "Sayı sor" }));
    expect(await within(panel).findByText(/Tesis bilgisi okunamadı/)).toBeTruthy();
    expect(within(panel).queryByRole("button", { name: "Kaç düşme oldu?" })).toBeNull();
  });

  it("offers a coordinator neither the active-staff question nor the staff link", async () => {
    release();
    fake.state.tables.user_consents = [{ user_id: "u-me", kind: "ai", version: "1", granted_at: "2026-01-01", withdrawn_at: null }];
    fake.state.invoke = async () => ({ data: { status: "answered", metric: "staff_active", kind: "now", from: null, to: null, value: 4, total: null, breakdown: [], scope: null, used: 1, limit: 200 }, error: null });
    await renderConsole("/console", "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Yardımcı" }));
    const panel = await screen.findByRole("dialog", { name: "Yardımcı" });
    click(within(panel).getByRole("button", { name: "Sayı sor" }));
    fireEvent.change(await within(panel).findByRole("textbox"), { target: { value: "kaç personel" } });
    click(within(panel).getByRole("button", { name: "Sor" }));
    expect(await within(panel).findByText("4 aktif personel var.")).toBeTruthy();
    expect(within(panel).queryByRole("link", { name: "Personel sayfasında aç" })).toBeNull();
  });
});

describe("guide and questions", () => {
  const entries = toEntries(HELP_SECTIONS);
  it("finds the setup sections by plain words, with or without Turkish letters", () => {
    expect(searchGuide(entries, "bakıcı atama")[0]?.number).toBe("5.3");
    expect(searchGuide(entries, "bakici atama")[0]?.number).toBe("5.3");
    expect(searchGuide(entries, "bakım evinde kurulum")[0]?.number).toBe("5.11");
    expect(searchGuide(entries, "qqqq")).toEqual([]);
  });
  it("leaves no markdown marks in any rendered section", () => {
    for (const section of HELP_SECTIONS) {
      for (const block of parseGuide(section.body)) {
        if (block.type === "p" || block.type === "quote") expect(block.text.startsWith("|") || block.text.startsWith("- ")).toBe(false);
      }
    }
  });
  it("keeps periods inside the organisation's days and never widens a scope", () => {
    expect(periodRange("lastMonth", "2027-01-15")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodRange("last12", "2026-12-28")).toEqual({ from: "2026-01-01", to: "2026-12-28" });
    const scopes = { today: "2026-12-28", isFacilityMode: true, facilities: [], units: [{ id: "u", name: "Kat 1", facilityId: "f", facilityName: "Çınar" }], teams: [], areas: [] };
    const facilities = [{ id: "f", name: "Çınar", kind: "care_center" as const }, { id: "g", name: "Gül", kind: "rest_home" as const }];
    const inUnit = questionGroups({ hasHomeCare: true, facilities, scopes, scope: { unit_id: "u" } });
    expect(inUnit.map((group) => group.key)).toEqual(["f"]);
    const inArea = questionGroups({ hasHomeCare: true, facilities, scopes, scope: { area: "Moda" } });
    expect(inArea.flatMap((group) => group.questions.map((question) => question.metric))).not.toContain("occupancy");
  });
  it("counts home care alone, never asks a coordinator about staff, and calls a link exact only where the page is", () => {
    const facilities = [{ id: "f", name: "Çınar", kind: "care_center" as const }];
    const scopes = { today: "2026-12-28", isFacilityMode: true, facilities: [{ id: "f", name: "Çınar" }], units: [], teams: [], areas: [] };
    const groups = questionGroups({ hasHomeCare: true, facilities, scopes, scope: {}, isCoordinator: true });
    expect(groups[0]?.filter).toEqual({ home_only: true });
    expect(groups[1]?.filter).toEqual({ facility_id: "f" });
    expect(groups.flatMap((group) => group.questions.map((question) => question.metric))).not.toContain("staff_active");
    expect(recordsLink("occupancy", "care_center", { facility_id: "f" }, scopes)).toEqual({ href: "/console/facility/beds?facility=f", isExact: true });
    expect(recordsLink("residents_on_leave", "care_center", { facility_id: "f" }, scopes)).toEqual({ href: "/console/residents?facility=f&tab=away", isExact: false });
    expect(recordsLink("visits_missed", "home", { home_only: true }, scopes).isExact).toBe(false);
  });
});

/* The app repository generates the guide index for the server; the console's copy has to be the same text. */
const SERVER_COPY = ["../premuri", "../premuri-test-build"].map((dir) => resolve(process.cwd(), dir, "supabase/functions/_shared/consoleAi/helpIndex.ts")).find((path) => existsSync(path));
describe("guide index copy", () => {
  it.skipIf(!SERVER_COPY)("equals the server's", () => {
    expect(readFileSync(resolve(process.cwd(), "src/console/lib/assist/helpIndex.ts"), "utf8")).toBe(readFileSync(SERVER_COPY as string, "utf8"));
  });
});
