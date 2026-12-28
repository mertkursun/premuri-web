import {
  FORM_STATUSES,
  type AssessmentAnswers, type AssessmentDetail, type AssessmentRow, type AssessmentSaved, type FormBand, type FormDetail, type FormInput, type FormList, type FormListItem, type FormOption,
  type FormQuestion, type FormSaved, type ResidentAssessments,
} from "../../types/facilityG2bAssess";
import { isRow, num, oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";

/** The facility's own assessment forms and their use on a resident (CARE-HOME-API §13.8). */
const RESIDENT_LIMIT = 50;

function parseOption(r: Row): FormOption | null {
  const label = str(r.label);
  const score = num(r.score);
  return label && score !== null ? { label, score } : null;
}
function parseQuestion(r: Row): FormQuestion | null {
  const id = str(r.id);
  const text = str(r.text);
  const options = strict(r.options, parseOption);
  return id && text && options ? { id, text, options } : null;
}
function parseBand(r: Row): FormBand | null {
  const min = num(r.min);
  const max = num(r.max);
  const label = str(r.label);
  return min !== null && max !== null && label ? { min, max, label } : null;
}
const bandsOf = (value: unknown): FormBand[] | null => (value === null || value === undefined ? [] : strict(value, parseBand));

function parseListItem(r: Row): FormListItem | null {
  const id = str(r.id);
  const seriesId = str(r.series_id);
  const version = num(r.version);
  const title = str(r.title);
  const status = oneOf(FORM_STATUSES, r.status);
  if (!id || !seriesId || version === null || !title || !status) return null;
  return { id, seriesId, version, title, status, questionCount: num(r.question_count) ?? 0, maxScore: num(r.max_score) ?? 0, publishedAt: str(r.published_at), updatedAt: str(r.updated_at) };
}
function parseList(data: unknown): FormList | null {
  if (!isRow(data) || typeof data.is_enabled !== "boolean") return null;
  const items = data.is_enabled ? strict(data.items, parseListItem) : [];
  return items ? { isEnabled: data.is_enabled, canEdit: data.can_edit === true, items } : null;
}

function parseForm(data: unknown): FormDetail | null {
  if (!isRow(data)) return null;
  const item = parseListItem({ ...data, question_count: 0 });
  const questions = strict(data.questions, parseQuestion);
  const bands = bandsOf(data.bands);
  if (!item || !questions || !bands) return null;
  return { id: item.id, seriesId: item.seriesId, version: item.version, title: item.title, status: item.status, maxScore: item.maxScore, publishedAt: item.publishedAt, updatedAt: item.updatedAt, description: str(data.description), archivedAt: str(data.archived_at), questions, bands };
}

function parseSaved(data: unknown): FormSaved | null {
  if (!isRow(data)) return null;
  const id = str(data.id);
  const seriesId = str(data.series_id);
  const version = num(data.version);
  return id && seriesId && version !== null ? { id, seriesId, version, isNew: data.is_new === true } : null;
}

/** Exactly the keys the server agreed on: no question id, no empty description, no empty band list. */
export const toFormPayload = (form: FormInput): Row => ({
  title: form.title,
  ...(form.description ? { description: form.description } : {}),
  questions: form.questions.map((question) => ({ text: question.text, options: question.options.map((option) => ({ label: option.label, score: option.score })) })),
  ...(form.bands.length > 0 ? { bands: form.bands.map((band) => ({ min: band.min, max: band.max, label: band.label })) } : {}),
});

export const fetchAssessmentForms = (orgId: string, isArchivedIncluded: boolean): Promise<OrgResult<FormList>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_forms", { p_org_id: orgId, p_include_archived: isArchivedIncluded }), parseList);

export const fetchAssessmentForm = (formId: string): Promise<OrgResult<FormDetail>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_form", { p_form_id: formId }), parseForm);

/** `formId` null opens a new series; a published form's id opens (or rewrites) the draft of its next version. */
export const saveAssessmentForm = (orgId: string, formId: string | null, form: FormInput): Promise<OrgResult<FormSaved>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_form_save", { p_org_id: orgId, p_form_id: formId, p_form: toFormPayload(form) }), parseSaved);

/** `hasRightsAck`: the facility says the questions are its own or licensed to it; the server refuses without it. */
export const publishAssessmentForm = (formId: string, hasRightsAck: boolean): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_form_publish", { p_form_id: formId, p_rights_ack: hasRightsAck }), anything);

export const archiveAssessmentForm = (formId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_form_archive", { p_form_id: formId }), anything);

function parseAssessment(r: Row): AssessmentRow | null {
  const id = str(r.id);
  const formTitle = str(r.form_title);
  const totalScore = num(r.total_score);
  const assessedAt = str(r.assessed_at);
  if (!id || !formTitle || totalScore === null || !assessedAt) return null;
  return { id, formTitle, totalScore, assessedAt, formId: str(r.form_id), formVersion: num(r.form_version) ?? 1, maxScore: num(r.max_score) ?? 0, bandLabel: str(r.band_label), assessorName: str(r.assessor_name), isVoided: r.is_voided === true };
}
function parseResident(data: unknown): ResidentAssessments | null {
  if (!isRow(data) || typeof data.is_enabled !== "boolean") return null;
  const items = data.is_enabled ? strict(data.items, parseAssessment) : [];
  return items ? { isEnabled: data.is_enabled, items } : null;
}

/** Newest first. One audit row per call. */
export const fetchResidentAssessments = (orgPatientId: string): Promise<OrgResult<ResidentAssessments>> =>
  runFacilityMed(() => getSupabase().rpc("org_resident_assessments", { p_org_patient_id: orgPatientId, p_limit: RESIDENT_LIMIT }), parseResident);

function parseAssessmentSaved(data: unknown): AssessmentSaved | null {
  if (!isRow(data)) return null;
  const id = str(data.id);
  const totalScore = num(data.total_score);
  const maxScore = num(data.max_score);
  return id && totalScore !== null && maxScore !== null ? { id, totalScore, maxScore, bandLabel: str(data.band_label) } : null;
}

/** `answers`: question id → index of the chosen option. The total and the label come back from the server. */
export const saveAssessment = (orgPatientId: string, formId: string, answers: AssessmentAnswers, note: string | null): Promise<OrgResult<AssessmentSaved>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_save", { p_org_patient_id: orgPatientId, p_form_id: formId, p_answers: answers, p_note: note }), parseAssessmentSaved);

export const voidAssessment = (assessmentId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_void", { p_assessment_id: assessmentId }), anything);

function parseAnswers(value: unknown): AssessmentAnswers | null {
  if (!isRow(value)) return null;
  const entries = Object.entries(value).flatMap(([key, index]): [string, number][] => (typeof index === "number" && Number.isInteger(index) ? [[key, index]] : []));
  return Object.fromEntries(entries);
}

function parseDetail(data: unknown): AssessmentDetail | null {
  if (!isRow(data) || !isRow(data.form)) return null;
  const id = str(data.id);
  const orgPatientId = str(data.org_patient_id);
  const title = str(data.form.title);
  const questions = strict(data.form.questions, parseQuestion);
  const bands = bandsOf(data.form.bands);
  const answers = parseAnswers(data.answers);
  const totalScore = num(data.total_score);
  const assessedAt = str(data.assessed_at);
  if (!id || !orgPatientId || !title || !questions || !bands || !answers || totalScore === null || !assessedAt) return null;
  return {
    id, orgPatientId, answers, totalScore, assessedAt,
    form: { id: str(data.form.id), title, version: num(data.form.version) ?? 1, questions, bands, maxScore: num(data.form.max_score) ?? 0 },
    bandLabel: str(data.band_label), note: str(data.note), assessorName: str(data.assessor_name), isVoided: data.is_voided === true, voidedAt: str(data.voided_at), canVoid: data.can_void === true,
  };
}

/** One assessment with the form as it was then. One audit row per call. */
export const fetchAssessmentDetail = (assessmentId: string): Promise<OrgResult<AssessmentDetail>> =>
  runFacilityMed(() => getSupabase().rpc("org_assessment_detail", { p_assessment_id: assessmentId }), parseDetail);
