import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasFamilyDraft, healthAccess } from "../lib/healthAi/access";
import { buildTemplate, MESSAGE_LIMIT } from "../lib/healthAi/template";
import { MESSAGE_LANGUAGES } from "../lib/healthAi/templateWords";
import type { AiState } from "../services/consoleAi";
import { aiState } from "./consoleAiData";
import { seedFacility } from "./facilityRows";
import { AuthContext, SIGNED_OUT } from "../auth/authContext";
import { EMPTY_ORG_STATE, OrgContext } from "../auth/orgContext";
import { membership } from "./fixtures";
import enAi from "../../i18n/locales/en/consoleAi.json";
import trAi from "../../i18n/locales/tr/consoleAi.json";
import { createFake } from "./fakeSupabase";
import { consentRow, detailJson, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { HealthConsentCard } = await import("../components/settings/HealthConsentCard");
const { FamilyDraftDialog } = await import("../components/ai/family/FamilyDraftDialog");
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));

const state = (over: Partial<AiState> = {}): AiState => ({ features: ["handover", "family", "translate"], ai: "ok", isAiEnabled: true, isDemo: false, isHealthOn: true, used: 1, limit: 200, dailyLimit: 60, resetsOn: "2027-01-01", ...over });
const release = (over: Record<string, unknown> = {}) => {
  fake.state.rpcs.console_ai_state = () => aiState({ features: ["handover", "family", "translate"], health: true, ...over });
};
const consent = (version: string | null) => {
  fake.state.tables.user_consents = version ? [{ user_id: "u-me", kind: "ai", version, granted_at: "2026-12-01T00:00:00Z", withdrawn_at: null }] : [];
};
let healthGranted = true;
const healthConsent = () => {
  fake.state.rpcs.console_health_consent = () => ({ required_version: "1", granted: healthGranted, granted_at: null, withdrawn_at: null });
  fake.state.rpcs.console_grant_health_consent = () => {
    healthGranted = true;
    return null;
  };
};
const sent: unknown[] = [];
const answer = (data: Record<string, unknown>) => {
  fake.state.invoke = async (_name, body) => {
    sent.push(body);
    return { data, error: null };
  };
};
const general = { id: "n-9", org_patient_id: null, resident_name: null, category: "equipment", priority: "normal", body: "Asansör bakımda.", is_open_task: false, closed_at: null, closed_by: null, author: "u-2", author_name: "Burak Er", created_at: "2026-12-28T19:00:00Z" };
const note = { id: "n-1", org_patient_id: "p-1", resident_name: "Ayten Demir", category: "health", priority: "high", body: "Gece ateşi 38,2 ölçüldü.", is_open_task: false, closed_at: null, closed_by: null, author: "u-2", author_name: "Burak Er", created_at: "2026-12-28T20:00:00Z" };
const handoverPage = async () => {
  seedFacility(fake);
  fake.state.rpcs.facility_handover_data = () => ({ unit_id: "un-1", acked_through: null, unread: 0, notes: [note, general], auto: [], sessions: [] });
  await renderConsole(FACILITY_PATHS.handover);
  await screen.findByText("Gece ateşi 38,2 ölçüldü.");
};
const sources = (items: unknown[]) => ({ mode: "care_center", exceptions_only: false, items, skipped_general: 0, truncated: false });
const source = { id: "n-1", type: "handover", at: "2026-12-28T20:00:00Z", local_time: "2026-12-28 23:00", patient_id: "p-1", patient_name: "Ayten Demir", category: "health", priority: "high", open_task: false, text: "Gece ateşi 38,2 ölçüldü.", detail: {} };

beforeEach(() => {
  fake = createFake();
  sent.length = 0;
  healthGranted = true;
  healthConsent();
});
afterEach(cleanup);

describe("health AI access", () => {
  it("leaves no trace while the feature, the health release or AI is off, and blocks on allowance or contract", () => {
    expect(healthAccess(state(), "handover")).toBe("ready");
    expect(healthAccess(state({ features: ["briefing"] }), "handover")).toBe("hidden");
    expect(healthAccess(state({ isHealthOn: false }), "translate")).toBe("hidden");
    expect(healthAccess(state({ isDemo: true }), "translate")).toBe("hidden");
    expect(healthAccess(state({ ai: "CONSOLE_AI_OFF" }), "family")).toBe("hidden");
    expect(healthAccess(state({ ai: "CONSOLE_AI_QUOTA" }), "family")).toBe("blocked");
    expect(healthAccess(state({ ai: "ORG_CONTRACT_INACTIVE" }), "handover")).toBe("hidden");
    expect(hasFamilyDraft(state({ ai: "ORG_CONTRACT_INACTIVE" }))).toBe(false);
    expect(healthAccess(null, "handover")).toBe("hidden");
    expect(hasFamilyDraft(state({ ai: "CONSOLE_AI_OFF", isHealthOn: false }))).toBe(true);
  });

  it("builds the model-free message in six languages and drops whole lines past the limit", () => {
    const facts = [{ id: "v", code: "visit", date: "2026-12-28", from: "09:00", to: "10:30" }, { id: "t", code: "task_skipped", title: "Yürüyüş" }];
    for (const language of MESSAGE_LANGUAGES) {
      const text = buildTemplate({ facts, kind: "visit", language, contact: "Elif", patient: "Ayten", day: "2026-12-28" });
      expect(text).toContain("Elif");
      expect(text).toContain("09:00–10:30");
      expect(text).not.toContain("{");
    }
    const long = Array.from({ length: 60 }, (_, index) => ({ id: String(index), code: "task_done", title: "Uzun görev adı ".repeat(3) }));
    const text = buildTemplate({ facts: long, kind: "day", language: "tr", contact: "Elif", patient: "Ayten", day: "2026-12-28" });
    expect(text.length).toBeLessThanOrEqual(MESSAGE_LIMIT);
    expect(text.endsWith("Sorularınız için bize ulaşabilirsiniz.")).toBe(true);
  });
});

describe("handover summary and translation", () => {
  it("draws nothing while the health features are not released", async () => {
    release({ health: false });
    await handoverPage();
    await waitFor(() => expect(fake.callsOf("console_ai_state")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Özetle" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Çevir" })).toBeNull();
  });

  it("asks the permission first, then summarizes and shows the original note", async () => {
    release();
    consent(null);
    fake.state.rpcs.grant_user_consent = () => {
      consent("1");
      return null;
    };
    fake.state.rpcs.console_handover_sources = () => sources([source]);
    answer({ status: "summary", items: [{ text: "Ateş ölçüldü.", patientName: "Ayten Demir", sources: [{ id: "n-1", type: "handover", at: source.at }] }], generatedAt: source.at });
    await handoverPage();
    click("Özetle");
    const dialog = await screen.findByRole("dialog", { name: "Yapay zekâ izni" });
    expect(sent).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "İzin ver" }));
    expect(await screen.findByText("Ateş ölçüldü.")).toBeTruthy();
    expect(sent).toEqual([{ feature: "handover", orgId: "o1", hours: 12, locale: "tr", unitId: "un-1" }]);
    fireEvent.click(screen.getByRole("button", { name: "Asıl notu göster" }));
    expect(screen.getByText(/Burak Er/, { selector: ".pc-handsum__source p" })).toBeTruthy();
    expect(screen.getByText("Her maddede doz, saat ve sayıları asıl nottan kontrol edin.")).toBeTruthy();
  });

  it("asks nothing of the model when the period has no note", async () => {
    release();
    consent("1");
    fake.state.rpcs.console_handover_sources = () => sources([]);
    answer({});
    await handoverPage();
    click("Özetle");
    expect(await screen.findByText("Bu dönemde not yok.")).toBeTruthy();
    expect(sent).toEqual([]);
  });

  it("records the health permission before the first note leaves, and sends nothing on cancel", async () => {
    release();
    consent("1");
    healthGranted = false;
    answer({ status: "translated", translation: "Night fever 38.2.", sourceLanguage: "tr" });
    await handoverPage();
    click("Çevir");
    const notice = await screen.findByRole("dialog", { name: "Bu işlem sağlık metni gönderir" });
    fireEvent.click(within(notice).getByRole("button", { name: "Vazgeç" }));
    expect(sent).toEqual([]);
    click("Çevir");
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Bu işlem sağlık metni gönderir" })).getByRole("button", { name: "İzin veriyorum" }));
    expect(await screen.findByText("Night fever 38.2.")).toBeTruthy();
    expect(screen.getByText("Doz, saat ve sayıları asıl metinden kontrol edin.")).toBeTruthy();
    expect(fake.callsOf("console_grant_health_consent")).toEqual([{ p_version: "1" }]);
    expect(screen.getByText("Gece ateşi 38,2 ölçüldü.")).toBeTruthy();
    click("Çeviriyi gizle");
    click("Çeviriyi göster");
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ feature: "translate", source: "handover", id: "n-1", target: "tr" });
  });

  it("asks again after the health permission was withdrawn", async () => {
    release();
    consent("1");
    answer({ status: "translated", translation: "Night fever 38.2.", sourceLanguage: "tr" });
    await handoverPage();
    healthGranted = false;
    click("Çevir");
    expect(await screen.findByRole("dialog", { name: "Bu işlem sağlık metni gönderir" })).toBeTruthy();
    expect(sent).toEqual([]);
  });

  it("reads the records again on reopening and drops a summary they no longer match", async () => {
    release();
    consent("1");
    let items = [source];
    fake.state.rpcs.console_handover_sources = () => sources(items);
    answer({ status: "summary", items: [{ text: "Ateş ölçüldü.", patientName: "Ayten Demir", sources: [{ id: "n-1", type: "handover", at: source.at }] }], generatedAt: source.at });
    await handoverPage();
    click("Özetle");
    expect(await screen.findByText("Ateş ölçüldü.")).toBeTruthy();
    expect(screen.getByText(/28 Ara/, { selector: ".pc-aidraft__head span" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Kapat" })[0]!);
    items = [{ ...source, text: "Düzeltildi." }];
    click("Özetle");
    expect(await screen.findByText("Kayıtlar değiştiği için eski özet kaldırıldı.")).toBeTruthy();
    expect(screen.queryByText("Ateş ölçüldü.")).toBeNull();
    expect(sent).toHaveLength(1);
  });
});

describe("family message", () => {
  const PAGE = "/console/patients/g-1";
  const facts = { kind: "visit", patient_name: "Hatice Yıldırım", day: "2026-12-28", facts: [{ id: "v1", code: "visit", date: "2026-12-28", from: "09:00", to: "10:00", minutes: 60 }] };
  const patientPage = async (more: Record<string, unknown>[] = []) => {
    fake.state.rpcs.console_group_overview_page = () => [];
    fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım", { facility_id: null })];
    fake.state.tables.org_group_consents = [consentRow("1")];
    fake.state.tables.org_patient_contacts = [{ id: "c1", org_patient_id: "p-1", full_name: "Elif Yıldırım", relation: "kızı", phone: "+905550000000", is_primary: true }, ...more];
    fake.state.rpcs.console_family_facts = () => facts;
    await renderConsole(PAGE);
    fireEvent.click(await screen.findByRole("button", { name: "Aileye mesaj taslağı" }));
    return screen.findByRole("dialog", { name: "Aileye mesaj taslağı" });
  };

  it("works without a model, keeps copy closed until the text is confirmed and reopens the check after an edit", async () => {
    release({ health: false });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const dialog = await patientPage();
    const box = await within(dialog).findByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj metni" });
    expect(box.value).toContain("Merhaba Elif Yıldırım,");
    expect(box.value).toContain("09:00–10:00");
    expect(within(dialog).getByText("Hazır şablon · yapay zekâ kullanılmadı")).toBeTruthy();
    expect(within(dialog).queryByText("Doz, saat ve sayıları kayıtlardan kontrol edin.")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Yapay zekâ ile yaz" })).toBeNull();
    const copy = within(dialog).getByRole("button", { name: "Kopyala" });
    fireEvent.click(copy);
    expect(writeText).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Metni okudum, bilgiler doğru" }));
    fireEvent.click(copy);
    expect(await within(dialog).findByText("Metin kopyalandı.")).toBeTruthy();
    fireEvent.change(box, { target: { value: `${box.value} Sevgiler.` } });
    expect(within(dialog).getByRole<HTMLInputElement>("checkbox", { name: "Metni okudum, bilgiler doğru" }).checked).toBe(false);
    fireEvent.click(within(dialog).getByRole("button", { name: "Kapat" }));
    expect(within(dialog).getByText("Taslak silinsin mi? Metin saklanmaz.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Taslağı sil" }));
    expect(screen.queryByRole("textbox", { name: "Mesaj metni" })).toBeNull();
  });

  it("never carries a tick or a changed text over to another relative", async () => {
    release({ health: false });
    const dialog = await patientPage([{ id: "c2", org_patient_id: "p-1", full_name: "Can Yıldırım", relation: "oğlu", phone: null, is_primary: false }]);
    const box = await within(dialog).findByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj metni" });
    const tick = () => within(dialog).getByRole<HTMLInputElement>("checkbox", { name: "Metni okudum, bilgiler doğru" });
    const relative = within(dialog).getByLabelText("Yakın");
    fireEvent.change(box, { target: { value: "Elif Hanım, size özel." } });
    fireEvent.click(tick());
    fireEvent.change(relative, { target: { value: "c2" } });
    expect(box.value).toContain("Can Yıldırım");
    expect(box.value).not.toContain("Elif");
    expect(tick().checked).toBe(false);
    fireEvent.change(relative, { target: { value: "c1" } });
    expect(tick().checked).toBe(false);
  });

  it("says only that recognised names are kept back", () => {
    for (const text of [trAi.handover.footnote, trAi.handover.footnotePatient, trAi.consent.health.notSent, trAi.notice.body]) expect(text).toMatch(/[Tt]anınan/);
    for (const text of [enAi.handover.footnote, enAi.handover.footnotePatient, enAi.consent.health.notSent, enAi.notice.body]) expect(text).toMatch(/[Rr]ecognised/);
  });

  it("lets the health permission be withdrawn in settings", async () => {
    release();
    fake.state.rpcs.console_withdraw_health_consent = () => {
      healthGranted = false;
      return null;
    };
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me" }}>
          <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", memberships: [membership()], selected: membership(), selectedOrgId: membership().orgId }}>
            <HealthConsentCard />
          </OrgContext>
        </AuthContext>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Sağlık metni iznini geri al" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Sağlık metni iznini geri al" })).toBeNull());
    expect(fake.callsOf("console_withdraw_health_consent")).toHaveLength(1);
  });

  it("warns beside the choice that the incident description can name other people", async () => {
    release({ health: false });
    fake.state.tables.org_resident_contacts = [{ id: "r1", org_patient_id: "p-1", full_name: "Mehmet Demir", relation: "oğlu", phone: null, is_legal_representative: false, is_primary: true }];
    fake.state.rpcs.console_family_facts = () => ({ ...facts, kind: "incident", facts: [{ id: "i1", code: "incident", kind: "fall", date: "2026-12-28", time: "03:10", notified: [], description: null }] });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me" }}>
          <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", memberships: [membership()], selected: membership(), selectedOrgId: membership().orgId }}>
            <FamilyDraftDialog patientId="p-1" kind="incident" sourceId="i1" isResident onClose={() => undefined} />
          </OrgContext>
        </AuthContext>
      </QueryClientProvider>,
    );
    const choice = await screen.findByRole("checkbox", { name: "Olay açıklamasını da kat" });
    expect(document.getElementById(choice.getAttribute("aria-describedby") ?? "")?.textContent).toContain("başka kişilerin adlarını");
  });

  it("takes the approval away until the facts and the text have dropped an unticked description", async () => {
    release({ health: false });
    fake.state.tables.org_resident_contacts = [{ id: "r1", org_patient_id: "p-1", full_name: "Mehmet Demir", relation: "oğlu", phone: null, is_legal_representative: false, is_primary: true }];
    const incident = { id: "i1", code: "incident", kind: "fall", date: "2026-12-28", time: "03:10", notified: [] };
    let holdBack = false;
    let answerFacts: () => void = () => undefined;
    fake.state.rpcs.console_family_facts = async ({ p_include_description }) => {
      if (holdBack) await new Promise<void>((resolve) => { answerFacts = resolve; });
      return { ...facts, kind: "incident", facts: [{ ...incident, description: p_include_description ? "Koridorda kaydı." : null }] };
    };
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me" }}>
          <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", memberships: [membership()], selected: membership(), selectedOrgId: membership().orgId }}>
            <FamilyDraftDialog patientId="p-1" kind="incident" sourceId="i1" isResident onClose={() => undefined} />
          </OrgContext>
        </AuthContext>
      </QueryClientProvider>,
    );
    const include = await screen.findByRole("checkbox", { name: "Olay açıklamasını da kat" });
    const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj metni" });
    const confirm = () => screen.getByRole<HTMLInputElement>("checkbox", { name: "Metni okudum, bilgiler doğru" });
    fireEvent.click(include);
    await waitFor(() => expect(box().value).toContain("Koridorda kaydı."));
    holdBack = true;
    fireEvent.click(include);
    expect(box().value).toContain("Koridorda kaydı.");
    expect(confirm().disabled).toBe(true);
    answerFacts();
    await waitFor(() => expect(box().value).not.toContain("Koridorda kaydı."));
    expect(confirm().disabled).toBe(false);
  });

  it("records the version of the words it shows, not a newer one the server holds", async () => {
    release();
    consent("1");
    fake.state.rpcs.console_health_consent = () => ({ required_version: "2", granted: false, granted_at: null, withdrawn_at: null });
    answer({ status: "translated", translation: "Night fever 38.2.", sourceLanguage: "tr" });
    await handoverPage();
    click("Çevir");
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Bu işlem sağlık metni gönderir" })).getByRole("button", { name: "İzin veriyorum" }));
    await waitFor(() => expect(fake.callsOf("console_grant_health_consent")).toEqual([{ p_version: "1" }]));
  });

  it("writes with the model as it opens when nothing has to be asked, with the greeting added here", async () => {
    release();
    consent("1");
    answer({ status: "draft", draft: "Hatice bugün ziyaret edildi.", factIds: ["v1"], generatedAt: "2026-12-28T10:00:00Z" });
    const dialog = await patientPage();
    const box = await within(dialog).findByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj metni" });
    await waitFor(() => expect(box.value).toContain("Merhaba Elif Yıldırım,\n\nHatice bugün ziyaret edildi.\n\nSorularınız için bize ulaşabilirsiniz."));
    expect(within(dialog).getByText("Doz, saat ve sayıları kayıtlardan kontrol edin.")).toBeTruthy();
    expect(sent).toEqual([{ feature: "family", orgId: "o1", patientId: "p-1", kind: "visit", includeDescription: false, language: "tr", locale: "tr" }]);
  });

  it("prepares no draft for a day without records", async () => {
    release({ health: false });
    const all = facts.facts;
    facts.facts = [];
    const dialog = await patientPage();
    expect(await within(dialog).findByText("Bu güne ait kayıt yok; taslak hazırlanmadı.")).toBeTruthy();
    facts.facts = all;
  });
});

describe("summary of one person", () => {
  const open = async (mode: string) => {
    release();
    consent("1");
    fake.state.rpcs.console_group_overview_page = () => [];
    fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım", { facility_id: null })];
    fake.state.tables.org_group_consents = [consentRow("1")];
    fake.state.rpcs.console_handover_sources = () => ({ ...sources([source]), mode });
    answer({ status: "summary", items: [{ text: "Ateş ölçüldü.", patientName: "Hatice Yıldırım", sources: [{ id: "n-1", type: "handover", at: source.at }] }], generatedAt: source.at });
    await renderConsole("/console/patients/g-1");
    fireEvent.click(await screen.findByRole("button", { name: "Özet" }));
    await screen.findByText("Ateş ölçüldü.");
  };

  it("is called a visit summary in home care and never offers to go back to notes", async () => {
    await open("home");
    expect(screen.getByRole("heading", { name: "Son ziyaretler özeti" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Notların tümüne dön" })).toBeNull();
    expect(screen.getByRole("button", { name: "Sayfaya dön" })).toBeTruthy();
  });

  it("is a note summary for a facility resident", async () => {
    await open("resident");
    expect(screen.getByRole("heading", { name: "Devir özeti" })).toBeTruthy();
    expect(screen.queryByText(/Ziyaret, uyarı ve vardiya kayıtlarından/)).toBeNull();
    expect(screen.getByText(/son 12 saat/)).toBeTruthy();
  });
});

describe("records the summary does not cover", () => {
  const second = { ...source, id: "n-2", text: "Akşam yemeğini yemedi.", patient_name: "Ayten Demir" };
  const summarize = async (omitted: unknown[]) => {
    release();
    consent("1");
    fake.state.rpcs.console_handover_sources = () => sources([source, second]);
    answer({ status: "summary", items: [{ text: "Ateş ölçüldü.", patientName: "Ayten Demir", sources: [{ id: "n-1", type: "handover", at: source.at }] }], omitted, generatedAt: source.at });
    await handoverPage();
    click("Özetle");
    await screen.findByText("Ateş ölçüldü.");
  };

  it("says how many are left out, counts only what is covered and opens their own text", async () => {
    await summarize([{ id: "n-2", type: "handover", at: source.at, patientId: "p-1", patientName: "Ayten Demir" }]);
    expect(screen.getByText("1 kayıt özete alınamadı; notlardan okuyun.")).toBeTruthy();
    expect(screen.getByText(/2 kayıttan 1 tanesi özette/)).toBeTruthy();
    expect(screen.queryByText(/· 2 kayıt$/)).toBeNull();
    expect(screen.queryByText("Akşam yemeğini yemedi.")).toBeNull();
    click("Hangileri olduğunu göster");
    expect(screen.getByText("Akşam yemeğini yemedi.")).toBeTruthy();
  });

  it("shows no warning when every record is covered", async () => {
    await summarize([]);
    expect(screen.queryByText(/özete alınamadı/)).toBeNull();
    expect(screen.getByText(/· 2 kayıt$/)).toBeTruthy();
  });
});
