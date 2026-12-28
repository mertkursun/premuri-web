/** Shapes of the facility's own assessment forms (`apps/premuri/docs/CARE-HOME-API.md` §13.8). */

export const FORM_STATUSES = ["draft", "published", "archived"] as const;
export type FormStatus = (typeof FORM_STATUSES)[number];

export interface FormOption { label: string; score: number }
export interface FormQuestion { id: string; text: string; options: FormOption[] }
/** A label for a range of the total, both ends included. */
export interface FormBand { min: number; max: number; label: string }

export interface FormListItem {
  id: string;
  seriesId: string;
  version: number;
  title: string;
  status: FormStatus;
  questionCount: number;
  maxScore: number;
  publishedAt: string | null;
  updatedAt: string | null;
}
/** `isEnabled`: the facility's switch; `canEdit`: the caller may write forms. */
export interface FormList { isEnabled: boolean; canEdit: boolean; items: FormListItem[] }

export interface FormDetail {
  id: string;
  seriesId: string;
  version: number;
  title: string;
  description: string | null;
  status: FormStatus;
  questions: FormQuestion[];
  bands: FormBand[];
  maxScore: number;
  publishedAt: string | null;
  archivedAt: string | null;
  updatedAt: string | null;
}

/** What the save function takes: the server numbers the questions itself. */
export interface FormInput {
  title: string;
  description: string | null;
  questions: { text: string; options: FormOption[] }[];
  bands: FormBand[];
}
export interface FormSaved { id: string; seriesId: string; version: number; isNew: boolean }

/** Question id → index of the chosen option. */
export type AssessmentAnswers = Record<string, number>;

export interface AssessmentRow {
  id: string;
  formId: string | null;
  formTitle: string;
  formVersion: number;
  totalScore: number;
  maxScore: number;
  bandLabel: string | null;
  assessedAt: string;
  assessorName: string | null;
  isVoided: boolean;
}
export interface ResidentAssessments { isEnabled: boolean; items: AssessmentRow[] }
/** The server's own sum and label: what the screen shows after a save. */
export interface AssessmentSaved { id: string; totalScore: number; maxScore: number; bandLabel: string | null }

export interface AssessmentDetail {
  id: string;
  orgPatientId: string;
  /** The form as it was when the assessment was made. */
  form: { id: string | null; title: string; version: number; questions: FormQuestion[]; bands: FormBand[]; maxScore: number };
  answers: AssessmentAnswers;
  totalScore: number;
  bandLabel: string | null;
  note: string | null;
  assessedAt: string;
  assessorName: string | null;
  isVoided: boolean;
  voidedAt: string | null;
  canVoid: boolean;
}

export const ASSESS_LIMITS = {
  title: 80, description: 300,
  questionsMin: 1, questionsMax: 30, questionText: 200,
  optionsMin: 2, optionsMax: 8, optionLabel: 80, scoreMax: 20,
  bandsMax: 6, bandLabel: 40, bandScoreMax: 600,
  note: 300,
} as const;
