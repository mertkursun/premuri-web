import { ASSESS_LIMITS as L, type AssessmentAnswers, type FormBand, type FormDetail, type FormInput, type FormOption } from "../../types/facilityG2bAssess";

/**
 * The form editor's draft, its rules and the sums (CARE-HOME-API §13.8). Pure: the server checks the same rules again
 * and its total is the one that is stored. Nothing here suggests or interprets a score.
 */
export interface OptionDraft { key: string; label: string; score: string }
export interface QuestionDraft { key: string; text: string; options: OptionDraft[] }
export interface BandDraft { key: string; min: string; max: string; label: string }
export interface FormDraft { title: string; description: string; questions: QuestionDraft[]; bands: BandDraft[] }

export type ProblemCode = "required" | "questionCount" | "optionCount" | "score" | "range" | "overlap";
/** `path` names the field: `title`, `questions`, `q:<key>`, `q:<key>:options`, `o:<key>`, `o:<key>:score`, `b:<key>`, `b:<key>:range`. */
export interface FormProblem { path: string; code: ProblemCode }

let counter = 0;
/** A key for a row of the editor; never sent anywhere. */
export const newKey = (): string => `k${(counter += 1)}`;

export const emptyOption = (): OptionDraft => ({ key: newKey(), label: "", score: "" });
export const emptyQuestion = (): QuestionDraft => ({ key: newKey(), text: "", options: [emptyOption(), emptyOption()] });
export const emptyBand = (): BandDraft => ({ key: newKey(), min: "", max: "", label: "" });
export const emptyDraft = (): FormDraft => ({ title: "", description: "", questions: [emptyQuestion()], bands: [] });

export const draftFromForm = (form: FormDetail): FormDraft => ({
  title: form.title,
  description: form.description ?? "",
  questions: form.questions.map((question) => ({ key: newKey(), text: question.text, options: question.options.map((option) => ({ key: newKey(), label: option.label, score: String(option.score) })) })),
  bands: form.bands.map((band) => ({ key: newKey(), min: String(band.min), max: String(band.max), label: band.label })),
});

/** A whole number of `0…max` written with digits only; null otherwise. */
export function wholeNumber(text: string, max: number): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,4}$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value <= max ? value : null;
}

const isText = (text: string, max: number): boolean => text.trim().length >= 1 && text.trim().length <= max;

function questionProblems(question: QuestionDraft): FormProblem[] {
  const count = question.options.length;
  return [
    ...(isText(question.text, L.questionText) ? [] : [{ path: `q:${question.key}`, code: "required" as const }]),
    ...(count >= L.optionsMin && count <= L.optionsMax ? [] : [{ path: `q:${question.key}:options`, code: "optionCount" as const }]),
    ...question.options.flatMap((option): FormProblem[] => [
      ...(isText(option.label, L.optionLabel) ? [] : [{ path: `o:${option.key}`, code: "required" as const }]),
      ...(wholeNumber(option.score, L.scoreMax) === null ? [{ path: `o:${option.key}:score`, code: "score" as const }] : []),
    ]),
  ];
}

function bandProblems(bands: readonly BandDraft[]): FormProblem[] {
  const ranges = bands.map((band) => ({ key: band.key, min: wholeNumber(band.min, L.bandScoreMax), max: wholeNumber(band.max, L.bandScoreMax) }));
  return bands.flatMap((band, index): FormProblem[] => {
    const own = ranges[index];
    const isRangeOk = own !== undefined && own.min !== null && own.max !== null && own.min <= own.max;
    const overlaps = isRangeOk && ranges.some((other, at) => at < index && other.min !== null && other.max !== null && other.min <= other.max && other.min <= (own.max ?? 0) && (own.min ?? 0) <= other.max);
    return [
      ...(isText(band.label, L.bandLabel) ? [] : [{ path: `b:${band.key}`, code: "required" as const }]),
      ...(isRangeOk ? [] : [{ path: `b:${band.key}:range`, code: "range" as const }]),
      ...(overlaps ? [{ path: `b:${band.key}:range`, code: "overlap" as const }] : []),
    ];
  });
}

/** Everything that keeps the draft from being saved; empty when it may be sent. */
export function formProblems(draft: FormDraft): FormProblem[] {
  const count = draft.questions.length;
  return [
    ...(isText(draft.title, L.title) ? [] : [{ path: "title", code: "required" as const }]),
    ...(draft.description.trim().length <= L.description ? [] : [{ path: "description", code: "required" as const }]),
    ...(count >= L.questionsMin && count <= L.questionsMax ? [] : [{ path: "questions", code: "questionCount" as const }]),
    ...draft.questions.flatMap(questionProblems),
    ...(draft.bands.length <= L.bandsMax ? [] : [{ path: "bands", code: "range" as const }]),
    ...bandProblems(draft.bands),
  ];
}

/** The draft as the save function takes it. Rows that do not parse are left out: call `formProblems` first. */
export function toFormInput(draft: FormDraft): FormInput {
  const description = draft.description.trim();
  return {
    title: draft.title.trim(),
    description: description === "" ? null : description,
    questions: draft.questions.map((question) => ({
      text: question.text.trim(),
      options: question.options.flatMap((option): FormOption[] => {
        const score = wholeNumber(option.score, L.scoreMax);
        return score === null ? [] : [{ label: option.label.trim(), score }];
      }),
    })),
    bands: draft.bands.flatMap((band): FormBand[] => {
      const min = wholeNumber(band.min, L.bandScoreMax);
      const max = wholeNumber(band.max, L.bandScoreMax);
      return min === null || max === null ? [] : [{ min, max, label: band.label.trim() }];
    }),
  };
}

type Scored = readonly { options: readonly FormOption[] }[];
const highest = (options: readonly FormOption[]): number => options.reduce((best, option) => Math.max(best, option.score), 0);

/** The sum of every question's highest option. */
export const maxScoreOf = (questions: Scored): number => questions.reduce((sum, question) => sum + highest(question.options), 0);
/** The label of the range the total falls in; null when no range holds it. */
export const bandOf = (bands: readonly FormBand[], total: number): string | null => bands.find((band) => total >= band.min && total <= band.max)?.label ?? null;

export interface Sample { total: number; band: string | null }
/** What the form answers for "the first option everywhere" and "the highest option everywhere". */
export function sampleOf(input: FormInput): { first: Sample; highest: Sample } {
  const first = input.questions.reduce((sum, question) => sum + (question.options[0]?.score ?? 0), 0);
  const top = maxScoreOf(input.questions);
  return { first: { total: first, band: bandOf(input.bands, first) }, highest: { total: top, band: bandOf(input.bands, top) } };
}

type Asked = readonly { id: string; options: readonly FormOption[] }[];
export const isAnswered = (questions: Asked, answers: AssessmentAnswers): boolean =>
  questions.length > 0 && questions.every((question) => question.options[answers[question.id] ?? -1] !== undefined);
/** The running sum of what is chosen so far. The stored total is the server's. */
export const totalOf = (questions: Asked, answers: AssessmentAnswers): number =>
  questions.reduce((sum, question) => sum + (question.options[answers[question.id] ?? -1]?.score ?? 0), 0);
