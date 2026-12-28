import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiState, homeBriefing, inspection, mixedBriefing, summary } from "./consoleAiData";
import { createFake } from "./fakeSupabase";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { sectionsOf, visibleSections, hiddenOf } = await import("../lib/briefingModel");
const { fetchBriefing } = await import("../services/briefing");

const withAi = (over: Record<string, unknown> = {}) => {
  fake.state.rpcs.console_ai_state = () => aiState(over);
  fake.state.rpcs.console_briefing = () => homeBriefing();
};
const consent = (isGiven: boolean) => {
  fake.state.tables.user_consents = isGiven ? [{ user_id: "u-me", kind: "ai", version: "1", granted_at: "2026-12-01T00:00:00Z", withdrawn_at: null }] : [];
};
const trigger = () => screen.findByRole("button", { name: /^Sabah brifingi/ });
const card = async () => {
  fireEvent.click(await trigger());
  return screen.findByRole("dialog", { name: "Sabah brifingi" });
};

beforeEach(() => {
  fake = createFake();
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım"), patientRow("2", "Nermin Çelik")];
  fake.state.tables.org_members = [memberRow("selin", "caregiver")];
  fake.state.rpcs.console_group_overview_page = () => [];
});
afterEach(cleanup);

describe("server without console AI", () => {
  it("draws no card, no menu item and asks for nothing but the state", async () => {
    await renderConsole("/console");
    await screen.findByRole("navigation", { name: /./ });
    await waitFor(() => expect(fake.callsOf("console_ai_state")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: /^Sabah brifingi/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Denetim hazırlığı" })).toBeNull();
    expect(fake.callsOf("console_briefing")).toHaveLength(0);
  });

  it("answers the typed address of the checklist with no page", async () => {
    await renderConsole("/console/inspection");
    expect(await screen.findByText(/Bu adreste bir sayfa yok/i)).toBeTruthy();
  });

  it("reads a missing briefing function as no briefing", async () => {
    await expect(fetchBriefing("o1", null)).resolves.toBeNull();
  });
});

describe("briefing model", () => {
  const parsed = async (raw: unknown) => {
    fake.state.rpcs.console_briefing = () => raw;
    const value = await fetchBriefing("o1", null);
    if (!value) throw new Error("no briefing");
    return value;
  };

  it("shows five rows and counts the rest", async () => {
    const briefing = await parsed(homeBriefing());
    const shown = visibleSections(sectionsOf(briefing));
    expect(shown.flatMap((section) => section.rows)).toHaveLength(5);
    expect(hiddenOf(briefing, shown)).toEqual({ types: 2, jobs: 8 });
  });

  it("keeps at least one row of every filled section", async () => {
    const shown = visibleSections(sectionsOf(await parsed(mixedBriefing())));
    expect(shown.map((section) => section.rows.length)).toEqual([3, 1, 1]);
  });
});

describe("briefing card", () => {
  it("lists the work and sends nothing until the button is pressed", async () => {
    withAi();
    await renderConsole("/console");
    const region = await card();
    expect(await within(region).findByRole("link", { name: /1 açık SOS/ })).toBeTruthy();
    expect(within(region).getByText(/Listede olmayan 2 tür, 8 iş daha var/)).toBeTruthy();
    expect(fake.callsOf("org-console-ai")).toHaveLength(0);
  });

  it("asks for the permission first, and 'not now' sends nothing", async () => {
    withAi();
    consent(false);
    await renderConsole("/console");
    await card();
    fireEvent.click(await screen.findByRole("button", { name: "Özetle" }));
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(2));
    click("Şimdi değil");
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    expect(fake.callsOf("org-console-ai")).toHaveLength(0);
  });

  it("writes a labelled draft and says when the list has moved since", async () => {
    withAi();
    consent(true);
    fake.state.invoke = async () => ({ data: summary(19), error: null });
    await renderConsole("/console");
    await card();
    fireEvent.click(await screen.findByRole("button", { name: "Özetle" }));
    const draft = await screen.findByRole("region", { name: "Yapay zekâ taslağı" });
    expect(within(draft).getByRole("link", { name: "3 İyiyim gelmedi" })).toBeTruthy();
    expect(screen.getByText(/Liste değişti/)).toBeTruthy();
    expect(fake.callsOf("org-console-ai")).toEqual([{ feature: "briefing", orgId: "o1", locale: "tr" }]);
  });

  it.each([
    ["CONSOLE_AI_MISMATCH", /uyuşmadığı için/],
    ["CONSOLE_AI_FAILED", /hakkınızdan düşmedi/],
  ])("says why after %s and offers another try", async (code, text) => {
    withAi();
    consent(true);
    fake.state.invoke = async () => ({ data: null, error: { context: new Response(JSON.stringify({ error: code }), { status: 502 }) } });
    await renderConsole("/console");
    await card();
    fireEvent.click(await screen.findByRole("button", { name: "Özetle" }));
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });

  it("keeps the button, disabled with its reason, when the allowance is used up", async () => {
    withAi({ ai: "CONSOLE_AI_QUOTA", used: 200 });
    await renderConsole("/console");
    await card();
    const button = await screen.findByRole("button", { name: "Özetle" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(/200 \/ 200\). 1 Ocak’ta yenilenir/)).toBeTruthy();
    fireEvent.click(button);
    expect(fake.callsOf("org-console-ai")).toHaveLength(0);
  });

  it.each(["CONSOLE_AI_OFF", "ORG_DEMO_READ_ONLY"])("has no button with %s, and the list stays", async (ai) => {
    withAi({ ai });
    await renderConsole("/console");
    await card();
    expect(await screen.findByRole("link", { name: /açık SOS/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Özetle" })).toBeNull();
  });
});

describe("briefing button", () => {
  it("shows the count and an open SOS, and opens nothing by itself", async () => {
    withAi();
    await renderConsole("/console");
    const button = await screen.findByRole("button", { name: "Sabah brifingi, 20 bekleyen iş, açık SOS var" });
    expect(button.getAttribute("data-urgent")).toBe("true");
    expect(button.closest(".pc-pagebar")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("link", { name: /açık SOS/ })).toBeNull();
  });

  it("closes on Escape and gives the focus back", async () => {
    withAi();
    await renderConsole("/console");
    const dialog = await card();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(await trigger());
  });

  it("closes when a row is followed", async () => {
    withAi();
    await renderConsole("/console");
    const dialog = await card();
    fireEvent.click(await within(dialog).findByRole("link", { name: /açık SOS/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.search).toContain("code=sos");
  });

  it("stays open when only the permission question is cancelled", async () => {
    withAi();
    consent(false);
    await renderConsole("/console");
    await card();
    fireEvent.click(await screen.findByRole("button", { name: "Özetle" }));
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(2));
    fireEvent(screen.getAllByRole("dialog")[1] as HTMLElement, new Event("cancel", { cancelable: true, bubbles: false }));
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
  });

  it("keeps the draft while the dialog is closed", async () => {
    withAi();
    consent(true);
    fake.state.invoke = async () => ({ data: summary(), error: null });
    await renderConsole("/console");
    await card();
    fireEvent.click(await screen.findByRole("button", { name: "Özetle" }));
    await screen.findByRole("region", { name: "Yapay zekâ taslağı" });
    fireEvent.click(screen.getAllByRole("button", { name: "Kapat" }).at(-1) as HTMLElement);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await card();
    expect(screen.getByRole("region", { name: "Yapay zekâ taslağı" })).toBeTruthy();
    expect(fake.callsOf("org-console-ai")).toHaveLength(1);
  });
});

describe("audit readiness", () => {
  beforeEach(() => {
    withAi({ ai: "CONSOLE_AI_OFF" });
    fake.state.rpcs.console_inspection = ({ p_month }) => inspection(String(p_month));
  });

  it("counts the checks with gaps and names the records on demand", async () => {
    await renderConsole("/console/inspection");
    expect(await screen.findByText("5", { selector: ".pc-figure" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Denetim hazırlığı" })).toBeTruthy();
    const show = screen.getAllByRole("button", { name: /Göster: Rızası/ })[0] as HTMLElement;
    fireEvent.click(show);
    expect(await screen.findByRole("link", { name: "Hatice Yıldırım" })).toBeTruthy();
    /* "uygunluk" is in the required sentence; the verdict "uygun" must appear nowhere. */
    expect(screen.queryByText(/uygun(?!luk)/i)).toBeNull();
  });

  it("logs the export before the file, with the version and the sentence in it", async () => {
    fake.state.rpcs.org_log_export = () => true;
    let file: Blob | null = null;
    URL.createObjectURL = (blob: Blob | MediaSource) => {
      file = blob as Blob;
      return "blob:x";
    };
    URL.revokeObjectURL = () => undefined;
    HTMLAnchorElement.prototype.click = () => undefined;
    await renderConsole("/console/inspection");
    await screen.findByText("5", { selector: ".pc-figure" });
    click("CSV indir");
    await waitFor(() => expect(file).not.toBeNull());
    expect(fake.callsOf("org_log_export")).toEqual([{ p_org_id: "o1", p_kind: "inspection", p_count: 11 }]);
    expect(await (file as unknown as Blob).text()).toContain("Premuri kontrol listesi v1; mevzuat uygunluk hükmü değildir");
  });
});

describe("settings", () => {
  const settingsRow = { id: "o1", name: "Sarmaşık", legal_name: "Sarmaşık Ltd", timezone: "Europe/Istanbul", controller_contact_email: null, visit_location_mode: "off", ai_enabled: true };

  it("keeps the old card while no console feature is published", async () => {
    fake.state.tables.organizations = [settingsRow];
    fake.state.rpcs.console_ai_state = () => aiState({ features: [] });
    await renderConsole("/console/settings");
    expect(await screen.findByText(/Kapalıyken kurum gruplarında/)).toBeTruthy();
    expect(screen.queryByText("Kurum paneli", { selector: "strong" })).toBeNull();
  });

  it("shows the two places, the allowance and takes the permission back", async () => {
    fake.state.tables.organizations = [settingsRow];
    fake.state.rpcs.console_ai_state = () => aiState();
    fake.state.rpcs.withdraw_user_consent = () => null;
    consent(true);
    await renderConsole("/console/settings");
    expect(await screen.findByText("37 / 200 istek kullanıldı")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "İzni geri al" }));
    await waitFor(() => expect(fake.callsOf("withdraw_user_consent")).toEqual([{ p_kind: "ai" }]));
  });
});
