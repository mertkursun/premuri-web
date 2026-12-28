import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { AuthContext, SIGNED_OUT } from "../auth/authContext";
import { EMPTY_ORG_STATE, OrgContext } from "../auth/orgContext";
import { bandOf, emptyDraft, formProblems, isAnswered, maxScoreOf, sampleOf, toFormInput, totalOf, wholeNumber, type FormDraft } from "../lib/facility/assessments";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";
import { membership } from "./fixtures";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS, facilityMenuFor, facilityPageFor } = await import("../routes/facilityPaths");
const { facilityRail } = await import("../components/shell/facilityRail");
const service = await import("../services/facility/assessments");
const { ResidentAssessmentList } = await import("../components/facility/assessments/ResidentAssessmentList");

const PATH = FACILITY_PATHS.assessmentForms;
const MENU = "Değerlendirme formları";
const RIGHTS = /Lisanslı ölçeklerin metinlerini kopyalamayın/;
const DISCLAIMER = /tıbbi değerlendirme yerine geçmez/;
const last = (name: string) => fake.callsOf(name).at(-1);

const listItem = (over: Record<string, unknown> = {}) => ({ id: "fm1", series_id: "s1", version: 1, title: "Örnek form", status: "draft", question_count: 2, max_score: 5, published_at: null, updated_at: "2026-12-20T09:00:00Z", ...over });
const formList = (items: unknown[], over: Record<string, unknown> = {}) => ({ is_enabled: true, can_edit: true, items, ...over });
const questions = [
  { id: "q1", text: "Soru 1", options: [{ label: "Seçenek A", score: 0 }, { label: "Seçenek B", score: 2 }] },
  { id: "q2", text: "Soru 2", options: [{ label: "Seçenek A", score: 1 }, { label: "Seçenek B", score: 3 }] },
];
const bands = [{ min: 0, max: 2, label: "Düşük" }, { min: 3, max: 5, label: "Yüksek" }];
const formDetail = (over: Record<string, unknown> = {}) => ({ ...listItem(), description: null, questions, bands, archived_at: null, ...over });
const assessment = (over: Record<string, unknown> = {}) => ({ id: "a1", form_id: "fm1", form_title: "Örnek form", form_version: 1, total_score: 3, max_score: 5, band_label: "Yüksek", assessed_at: "2026-12-26T09:00:00Z", assessor_name: "Ece Tan", is_voided: false, ...over });
const assessmentDetail = (over: Record<string, unknown> = {}) => ({
  id: "a1", org_patient_id: "p-1", form: { id: "fm1", title: "Örnek form", version: 1, questions, bands, max_score: 5 }, answers: { q1: 1, q2: 0 }, total_score: 3, band_label: "Yüksek", note: "Sabah yapıldı.",
  assessed_at: "2026-12-26T09:00:00Z", assessor_name: "Ece Tan", is_voided: false, voided_at: null, can_void: true, ...over,
});

async function renderResident() {
  await i18n.changeLanguage("tr");
  const selected = membership({ role: "owner" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me", email: "deniz@kurum.com.tr", currentAal: "aal2", nextAal: "aal2" }}>
        <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", memberships: [selected], selected, selectedOrgId: selected.orgId }}>
          <ResidentAssessmentList orgPatientId="p-1" residentName="Ayten Demir" />
        </OrgContext>
      </AuthContext>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
});
afterEach(cleanup);

describe("assessment form rules (pure)", () => {
  const draft = (): FormDraft => ({
    title: "Örnek form", description: "",
    questions: [
      { key: "a", text: "Soru 1", options: [{ key: "a1", label: "Seçenek A", score: "0" }, { key: "a2", label: "Seçenek B", score: "2" }] },
      { key: "b", text: "Soru 2", options: [{ key: "b1", label: "Seçenek A", score: "1" }, { key: "b2", label: "Seçenek B", score: "3" }] },
    ],
    bands: [{ key: "x", min: "0", max: "2", label: "Düşük" }, { key: "y", min: "3", max: "5", label: "Yüksek" }],
  });

  it("accepts a complete draft and turns it into what the server takes", () => {
    expect(formProblems(draft())).toEqual([]);
    const input = toFormInput(draft());
    expect(input).toEqual({ title: "Örnek form", description: null, questions: questions.map(({ text, options }) => ({ text, options })), bands });
    expect(maxScoreOf(input.questions)).toBe(5);
    expect(sampleOf(input)).toEqual({ first: { total: 1, band: "Düşük" }, highest: { total: 5, band: "Yüksek" } });
  });

  it("names every broken rule by its field", () => {
    const broken: FormDraft = {
      title: " ", description: "",
      questions: [{ key: "a", text: "", options: [{ key: "a1", label: "", score: "21" }] }],
      bands: [{ key: "x", min: "5", max: "2", label: "" }, { key: "y", min: "0", max: "10", label: "Orta" }, { key: "z", min: "10", max: "601", label: "Üst" }, { key: "w", min: "4", max: "12", label: "Çakışan" }],
    };
    expect(formProblems(broken)).toEqual([
      { path: "title", code: "required" }, { path: "q:a", code: "required" }, { path: "q:a:options", code: "optionCount" }, { path: "o:a1", code: "required" }, { path: "o:a1:score", code: "score" },
      { path: "b:x", code: "required" }, { path: "b:x:range", code: "range" }, { path: "b:z:range", code: "range" }, { path: "b:w:range", code: "overlap" },
    ]);
    expect(formProblems({ ...emptyDraft(), title: "Örnek form", questions: [] })).toContainEqual({ path: "questions", code: "questionCount" });
    expect(formProblems({ ...draft(), bands: Array.from({ length: 7 }, (_, n) => ({ key: `k${n}`, min: String(n * 2), max: String(n * 2 + 1), label: "Etiket" })) })).toContainEqual({ path: "bands", code: "range" });
  });

  it("reads whole numbers only, and sums what is chosen", () => {
    expect([wholeNumber("7", 20), wholeNumber(" 20 ", 20), wholeNumber("21", 20), wholeNumber("1.5", 20), wholeNumber("-1", 20), wholeNumber("", 20)]).toEqual([7, 20, null, null, null, null]);
    expect(isAnswered(questions, { q1: 1 })).toBe(false);
    expect(isAnswered(questions, { q1: 1, q2: 5 })).toBe(false);
    expect(isAnswered(questions, { q1: 1, q2: 0 })).toBe(true);
    expect(totalOf(questions, { q1: 1, q2: 0 })).toBe(3);
    expect([bandOf(bands, 2), bandOf(bands, 3), bandOf(bands, 9)]).toEqual(["Düşük", "Yüksek", null]);
  });
});

describe("assessment services", () => {
  it("sends the agreed parameter names and only the agreed keys of a form", async () => {
    fake.state.rpcs.org_assessment_form_save = () => ({ status: "saved", id: "fm9", series_id: "s9", version: 2, is_new: true });
    const input = { title: "Örnek form", description: null, questions: [{ text: "Soru 1", options: [{ label: "Seçenek A", score: 0 }, { label: "Seçenek B", score: 2 }] }], bands: [] };
    expect(await service.saveAssessmentForm("o1", null, input)).toEqual({ ok: true, data: { id: "fm9", seriesId: "s9", version: 2, isNew: true } });
    expect(last("org_assessment_form_save")).toEqual({ p_org_id: "o1", p_form_id: null, p_form: { title: "Örnek form", questions: input.questions } });
    await service.saveAssessmentForm("o1", "fm1", { ...input, description: "Kısa açıklama", bands });
    expect(last("org_assessment_form_save")).toEqual({ p_org_id: "o1", p_form_id: "fm1", p_form: { title: "Örnek form", description: "Kısa açıklama", questions: input.questions, bands } });
  });

  it("maps the reads and the other writes", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([listItem()]);
    fake.state.rpcs.org_assessment_form = () => formDetail();
    fake.state.rpcs.org_assessment_form_publish = () => ({ status: "published" });
    fake.state.rpcs.org_assessment_form_archive = () => ({ status: "archived" });
    fake.state.rpcs.org_assessment_save = () => ({ status: "recorded", id: "a2", total_score: 3, max_score: 5, band_label: "Yüksek" });
    fake.state.rpcs.org_assessment_void = () => ({ status: "voided" });
    fake.state.rpcs.org_resident_assessments = () => ({ is_enabled: true, items: [assessment()] });
    fake.state.rpcs.org_assessment_detail = () => assessmentDetail();

    const forms = await service.fetchAssessmentForms("o1", true);
    expect(last("org_assessment_forms")).toEqual({ p_org_id: "o1", p_include_archived: true });
    expect(forms).toMatchObject({ ok: true, data: { isEnabled: true, canEdit: true, items: [{ id: "fm1", seriesId: "s1", status: "draft", questionCount: 2, maxScore: 5 }] } });
    expect(await service.fetchAssessmentForm("fm1")).toMatchObject({ ok: true, data: { id: "fm1", questions: [{ id: "q1" }, { id: "q2" }], bands } });
    expect(last("org_assessment_form")).toEqual({ p_form_id: "fm1" });
    await service.publishAssessmentForm("fm1", true);
    expect(last("org_assessment_form_publish")).toEqual({ p_form_id: "fm1", p_rights_ack: true });
    await service.archiveAssessmentForm("fm1");
    expect(last("org_assessment_form_archive")).toEqual({ p_form_id: "fm1" });
    expect(await service.saveAssessment("p-1", "fm1", { q1: 1, q2: 0 }, null)).toEqual({ ok: true, data: { id: "a2", totalScore: 3, maxScore: 5, bandLabel: "Yüksek" } });
    expect(last("org_assessment_save")).toEqual({ p_org_patient_id: "p-1", p_form_id: "fm1", p_answers: { q1: 1, q2: 0 }, p_note: null });
    await service.voidAssessment("a1");
    expect(last("org_assessment_void")).toEqual({ p_assessment_id: "a1" });
    expect(await service.fetchResidentAssessments("p-1")).toMatchObject({ ok: true, data: { isEnabled: true, items: [{ id: "a1", formTitle: "Örnek form", totalScore: 3, isVoided: false }] } });
    expect(last("org_resident_assessments")).toEqual({ p_org_patient_id: "p-1", p_limit: 50 });
    expect(await service.fetchAssessmentDetail("a1")).toMatchObject({ ok: true, data: { orgPatientId: "p-1", answers: { q1: 1, q2: 0 }, canVoid: true, form: { maxScore: 5 } } });
    expect(last("org_assessment_detail")).toEqual({ p_assessment_id: "a1" });
  });

  it("refuses an answer without the agreed shape", async () => {
    fake.state.rpcs.org_assessment_forms = () => ({ items: [] });
    expect((await service.fetchAssessmentForms("o1", false)).ok).toBe(false);
  });
});

describe("the assessment forms item of the rail", () => {
  it("is a page of owner and manager that the menu lists only when it is switched on", () => {
    expect(facilityPageFor(PATH)?.roles).toEqual(["owner", "manager"]);
    for (const role of ["owner", "manager", "coordinator"] as const) expect(facilityMenuFor(role).map((item) => item.id)).not.toContain("assessmentForms");
    expect(facilityMenuFor("owner", ["assessmentForms"]).map((item) => item.id)).toContain("assessmentForms");
    expect(facilityMenuFor("coordinator", ["assessmentForms"]).map((item) => item.id)).not.toContain("assessmentForms");
    expect(facilityRail("manager", ["assessmentForms"])[2]?.items.at(-1)?.id).toBe("assessmentForms");
    expect(facilityRail("manager").flatMap((section) => section.items.map((item) => item.id))).not.toContain("assessmentForms");
  });

  it("shows the item to an owner whose facility has the switch on", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([]);
    await renderConsole(FACILITY_PATHS.board, "owner");
    expect((await screen.findByRole("link", { name: MENU })).getAttribute("href")).toBe(PATH);
  });

  it("has no item while the switch is off, on a server without the function, and after a failed read", async () => {
    for (const answer of [() => formList([], { is_enabled: false }), null, () => { throw new DbError("down", "08006"); }]) {
      fake = createFake();
      seedFacility(fake);
      if (answer) fake.state.rpcs.org_assessment_forms = answer;
      await renderConsole(FACILITY_PATHS.board, "manager");
      await screen.findByRole("link", { name: "Ziyaretçiler" });
      await waitFor(() => expect(fake.callsOf("org_assessment_forms")).toHaveLength(1));
      expect(screen.queryByRole("link", { name: MENU })).toBeNull();
      cleanup();
    }
  });

  it("never asks for a coordinator, and never shows the item", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([]);
    await renderConsole(FACILITY_PATHS.board, "coordinator");
    await screen.findByRole("link", { name: "Ziyaretçiler" });
    expect(screen.queryByRole("link", { name: MENU })).toBeNull();
    expect(fake.callsOf("org_assessment_forms")).toHaveLength(0);
  });
});

describe("the assessment forms page", () => {
  it("says the feature is not open yet when the address is typed while it is off or missing", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([], { is_enabled: false });
    await renderConsole(PATH);
    expect(await screen.findByText("Değerlendirme formları bu tesiste kapalı. Tesis ayarlarındaki Modüller bölümünden açılır.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yeni form" })).toBeNull();
    cleanup();
    fake = createFake();
    seedFacility(fake);
    await renderConsole(PATH);
    expect(await screen.findByText("Bu özellik henüz bu kurumda açılmadı.")).toBeTruthy();
  });

  it("offers a retry after a failed read, and an empty state without forms", async () => {
    let isDown = true;
    fake.state.rpcs.org_assessment_forms = () => {
      if (isDown) throw new DbError("down", "08006");
      return formList([]);
    };
    await renderConsole(PATH);
    await screen.findByRole("button", { name: "Yeniden dene" });
    isDown = false;
    click("Yeniden dene");
    expect(await screen.findByText("Henüz form yok")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yeni form" })).toBeTruthy();
  });

  it("lists the forms with the actions their status allows, and asks again with the archived ones", async () => {
    fake.state.rpcs.org_assessment_forms = ({ p_include_archived }) =>
      formList([listItem(), listItem({ id: "fm2", series_id: "s2", title: "Yayındaki form", status: "published", version: 3, published_at: "2026-12-01T09:00:00Z" }), ...(p_include_archived ? [listItem({ id: "fm3", series_id: "s3", title: "Eski form", status: "archived" })] : [])]);
    await renderConsole(PATH);
    const draftRow = (await screen.findByRole("rowheader", { name: "Örnek form" })).closest("tr") as HTMLElement;
    expect(within(draftRow).getAllByRole("button").map((button) => button.textContent)).toEqual(["Düzenle", "Yayınla", "Arşivle"]);
    expect(within(draftRow).getByText("Taslak")).toBeTruthy();
    const publishedRow = screen.getByRole("rowheader", { name: "Yayındaki form" }).closest("tr") as HTMLElement;
    expect(within(publishedRow).getAllByRole("button").map((button) => button.textContent)).toEqual(["Yeni sürüm", "Arşivle"]);
    expect(within(publishedRow).getByText("v3")).toBeTruthy();
    click("Arşivlenenleri göster");
    const archivedRow = (await screen.findByRole("rowheader", { name: "Eski form" })).closest("tr") as HTMLElement;
    expect(within(archivedRow).queryAllByRole("button")).toHaveLength(0);
    expect(last("org_assessment_forms")).toEqual({ p_org_id: "o1", p_include_archived: true });
  });

  it("has no write button for a reader", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([listItem()], { can_edit: false });
    await renderConsole(PATH);
    const row = (await screen.findByRole("rowheader", { name: "Örnek form" })).closest("tr") as HTMLElement;
    expect(within(row).queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Yeni form" })).toBeNull();
  });

  it("keeps the rights notice above a new form, marks what is missing, and saves only the agreed keys", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([]);
    fake.state.rpcs.org_assessment_form_save = () => ({ status: "saved", id: "fm1", series_id: "s1", version: 1, is_new: true });
    await renderConsole(PATH);
    await screen.findByText("Henüz form yok");
    click("Yeni form");
    const dialog = screen.getByRole("dialog", { name: "Yeni form" });
    expect(within(dialog).getByText(RIGHTS)).toBeTruthy();
    click("Taslağı kaydet");
    expect(within(dialog).getAllByText("Bu alan gerekli.").length).toBeGreaterThan(1);
    expect(within(dialog).getAllByText("0 ile 20 arasında tam sayı girin.")).toHaveLength(2);
    expect(fake.callsOf("org_assessment_form_save")).toHaveLength(0);
    expect(within(dialog).getByText(RIGHTS)).toBeTruthy();

    type("Form adı", "Örnek form");
    type("Soru 1", "Soru 1");
    type("Seçenek 1", "Seçenek A");
    type("Soru 1, seçenek 1 puanı", "0");
    type("Seçenek 2", "Seçenek B");
    type("Soru 1, seçenek 2 puanı", "4");
    click("Aralık ekle");
    type("Aralık 1 en az puan", "0");
    type("Aralık 1 en çok puan", "4");
    type("Aralık 1 etiketi", "Tek aralık");
    expect(within(dialog).getByText("En yüksek puan: 4")).toBeTruthy();
    expect(within(dialog).getByText("Hep ilk seçenek: 0 (Tek aralık)")).toBeTruthy();
    click("Taslağı kaydet");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(last("org_assessment_form_save")).toEqual({
      p_org_id: "o1", p_form_id: null,
      p_form: { title: "Örnek form", questions: [{ text: "Soru 1", options: [{ label: "Seçenek A", score: 0 }, { label: "Seçenek B", score: 4 }] }], bands: [{ min: 0, max: 4, label: "Tek aralık" }] },
    });
    await waitFor(() => expect(fake.callsOf("org_assessment_forms").length).toBeGreaterThan(1));
  });

  it("saves a published form under its own id as the draft of the next version, without question ids", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([listItem({ status: "published", published_at: "2026-12-01T09:00:00Z" })]);
    fake.state.rpcs.org_assessment_form = () => formDetail({ status: "published" });
    fake.state.rpcs.org_assessment_form_save = () => ({ status: "saved", id: "fm5", series_id: "s1", version: 2, is_new: true });
    await renderConsole(PATH);
    fireEvent.click(await screen.findByRole("button", { name: "Yeni sürüm: Örnek form" }));
    const dialog = await screen.findByRole("dialog", { name: "Yeni sürüm" });
    expect(within(dialog).getByText(RIGHTS)).toBeTruthy();
    expect(await within(dialog).findByDisplayValue("Soru 2")).toBeTruthy();
    expect(within(dialog).getByText(/yayındaki sürüm değişmez/)).toBeTruthy();
    click("Taslağı kaydet");
    await waitFor(() => expect(fake.callsOf("org_assessment_form_save")).toHaveLength(1));
    expect(last("org_assessment_form_save")).toEqual({ p_org_id: "o1", p_form_id: "fm1", p_form: { title: "Örnek form", questions: questions.map(({ text, options }) => ({ text, options })), bands } });
  });

  it("publishes only after the rights are confirmed", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([listItem()]);
    fake.state.rpcs.org_assessment_form_publish = () => ({ status: "published" });
    await renderConsole(PATH);
    fireEvent.click(await screen.findByRole("button", { name: "Yayınla: Örnek form" }));
    const dialog = screen.getByRole("dialog");
    const publish = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Yayınla" });
    expect(publish.disabled).toBe(true);
    fireEvent.click(publish);
    expect(fake.callsOf("org_assessment_form_publish")).toHaveLength(0);
    fireEvent.click(within(dialog).getByLabelText("Soruları kurumumuz hazırladı ya da kullanım hakkına sahibiz."));
    expect(publish.disabled).toBe(false);
    fireEvent.click(publish);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(last("org_assessment_form_publish")).toEqual({ p_form_id: "fm1", p_rights_ack: true });
  });

  it("archives after a confirmation, and keeps a refusal in the dialog", async () => {
    fake.state.rpcs.org_assessment_forms = () => formList([listItem()]);
    fake.state.rpcs.org_assessment_form_archive = () => { throw new DbError("NOT_ALLOWED"); };
    await renderConsole(PATH);
    fireEvent.click(await screen.findByRole("button", { name: "Arşivle: Örnek form" }));
    const dialog = screen.getByRole("dialog", { name: "“Örnek form” arşivlensin mi?" });
    expect(fake.callsOf("org_assessment_form_archive")).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Arşivle" }));
    expect(await within(dialog).findByRole("alert")).toBeTruthy();
    expect(last("org_assessment_form_archive")).toEqual({ p_form_id: "fm1" });
  });
});

describe("a resident's assessments", () => {
  it("draws nothing while the switch is off, on a server without the function, and after a failed read", async () => {
    for (const answer of [() => ({ is_enabled: false, items: [] }), null, () => { throw new DbError("down", "08006"); }]) {
      fake = createFake();
      if (answer) fake.state.rpcs.org_resident_assessments = answer;
      const view = await renderResident();
      await waitFor(() => expect(fake.callsOf("org_resident_assessments")).toHaveLength(1));
      await waitFor(() => expect(view.container.innerHTML).toBe(""));
      cleanup();
    }
  });

  it("says so when there is none yet, and lists them when there are", async () => {
    fake.state.rpcs.org_resident_assessments = () => ({ is_enabled: true, items: [] });
    await renderResident();
    expect(await screen.findByText("Henüz değerlendirme yok.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Değerlendirmeler" })).toBeTruthy();
    cleanup();
    fake.state.rpcs.org_resident_assessments = () => ({ is_enabled: true, items: [assessment(), assessment({ id: "a0", is_voided: true, band_label: null, assessor_name: null })] });
    await renderResident();
    const row = (await screen.findAllByRole("rowheader", { name: /^Örnek form · v1/ }))[0]?.closest("tr") as HTMLElement;
    expect(within(row).getByText("3 / 5")).toBeTruthy();
    expect(within(row).getByText("Yüksek")).toBeTruthy();
    expect(within(row).getByText("Ece Tan")).toBeTruthy();
    expect(screen.getAllByText("İptal edildi")).toHaveLength(1);
    expect(screen.getByText("Hesabı silinmiş kişi")).toBeTruthy();
  });

  it("saves only a fully answered form, and then shows the server's total and label", async () => {
    fake.state.rpcs.org_resident_assessments = () => ({ is_enabled: true, items: [] });
    fake.state.rpcs.org_assessment_forms = () => formList([listItem({ status: "published" }), listItem({ id: "fm2", series_id: "s2", title: "Taslak form" })]);
    fake.state.rpcs.org_assessment_form = () => formDetail({ status: "published" });
    /* Not what the screen would add up (2 + 1 = 3): the stored answer is the server's. */
    fake.state.rpcs.org_assessment_save = () => ({ status: "recorded", id: "a2", total_score: 4, max_score: 5, band_label: "Sunucu etiketi" });
    await renderResident();
    fireEvent.click(await screen.findByRole("button", { name: "Yeni değerlendirme" }));
    const dialog = screen.getByRole("dialog", { name: "Yeni değerlendirme: Ayten Demir" });
    const select = await within(dialog).findByLabelText("Form");
    expect(within(select).getAllByRole("option").map((option) => option.textContent)).toEqual(["Form seçin", "Örnek form · v1"]);
    fireEvent.change(select, { target: { value: "fm1" } });
    const first = await within(dialog).findByRole("group", { name: "Soru 1" });
    const save = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Kaydet" });
    expect(save.disabled).toBe(true);
    fireEvent.click(within(first).getByLabelText("Seçenek B (2)"));
    expect(save.disabled).toBe(true);
    expect(within(dialog).getByText("Toplam: 2 / 5")).toBeTruthy();
    fireEvent.click(within(within(dialog).getByRole("group", { name: "Soru 2" })).getByLabelText("Seçenek A (1)"));
    expect(within(dialog).getByText("Toplam: 3 / 5")).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText("Not (isteğe bağlı)"), { target: { value: " Sabah yapıldı. " } });
    fireEvent.click(save);
    expect(await within(dialog).findByText("Puan: 4 / 5")).toBeTruthy();
    expect(within(dialog).getByText("Etiket: Sunucu etiketi")).toBeTruthy();
    expect(within(dialog).getByText(DISCLAIMER)).toBeTruthy();
    expect(within(dialog).queryByText("Toplam: 3 / 5")).toBeNull();
    expect(last("org_assessment_save")).toEqual({ p_org_patient_id: "p-1", p_form_id: "fm1", p_answers: { q1: 1, q2: 0 }, p_note: "Sabah yapıldı." });
    await waitFor(() => expect(fake.callsOf("org_resident_assessments").length).toBeGreaterThan(1));
  });

  it("shows a stored assessment with the fixed note, and voids it only after a confirmation", async () => {
    fake.state.rpcs.org_resident_assessments = () => ({ is_enabled: true, items: [assessment()] });
    fake.state.rpcs.org_assessment_detail = () => assessmentDetail();
    fake.state.rpcs.org_assessment_void = () => ({ status: "voided" });
    await renderResident();
    fireEvent.click(await screen.findByRole("button", { name: "Görüntüle" }));
    const dialog = await screen.findByRole("dialog", { name: "Örnek form · v1" });
    expect(within(dialog).getByText("Seçenek B (2)")).toBeTruthy();
    expect(within(dialog).getByText("Puan: 3 / 5")).toBeTruthy();
    expect(within(dialog).getByText("Etiket: Yüksek")).toBeTruthy();
    expect(within(dialog).getByText("Not: Sabah yapıldı.")).toBeTruthy();
    expect(within(dialog).getByText(DISCLAIMER)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "İptal et" }));
    expect(fake.callsOf("org_assessment_void")).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Değerlendirmeyi iptal et" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(last("org_assessment_void")).toEqual({ p_assessment_id: "a1" });
  });

  it("offers no void when the server says the caller may not, or when it is voided already", async () => {
    fake.state.rpcs.org_resident_assessments = () => ({ is_enabled: true, items: [assessment()] });
    for (const over of [{ can_void: false }, { can_void: true, is_voided: true, voided_at: "2026-12-26T10:00:00Z" }]) {
      fake.state.rpcs.org_assessment_detail = () => assessmentDetail(over);
      await renderResident();
      fireEvent.click(await screen.findByRole("button", { name: "Görüntüle" }));
      const dialog = await screen.findByRole("dialog", { name: "Örnek form · v1" });
      expect(within(dialog).queryByRole("button", { name: "İptal et" })).toBeNull();
      cleanup();
    }
  });
});
