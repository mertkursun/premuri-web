/** Input of the roster proposal (CONSOLE-AI-CONTRACT §13) and the draft built from it. Instants are epoch milliseconds. */
export interface SuggestSettings { minRestHours: number; weeklyHoursHigh: number; nightRatioHigh: number }
export interface Absence { from: string; to: string }
export interface Member { memberId: string; userId: string; name: string; teamIds: string[]; unitIds: string[]; patientIds: string[]; absences: Absence[] }
export interface Patient { id: string; groupId: string; name: string; areaLabel: string | null; teamIds: string[] }
export interface Unit { id: string; name: string; ratioLimit: number | null; residents: number }
export interface Template { id: string; name: string; startTime: string; durationMin: number }
export interface Shift { id: string; memberId: string | null; patientId: string | null; unitId: string | null; start: number; end: number }

export interface RosterInputs {
  mode: "home" | "facility";
  weekStart: string;
  timeZone: string;
  settings: SuggestSettings;
  staff: Member[];
  patients: Patient[];
  units: Unit[];
  templates: Template[];
  shifts: Shift[];
}

/** One place to be filled: a visit of a patient, or one person on a unit shift. */
export interface Slot { id: string; targetId: string; day: string; start: number; end: number; templateId: string | null }

/** `member`: the member picked for a slot, or null when it stays empty. Nothing of this is stored anywhere. */
export type Picks = Readonly<Record<string, string | null>>;

export type BlockCode = "notAssigned" | "absent" | "overlap" | "tooLong" | "rest" | "weekly";
/** `hours`: the rest that would remain, or the week's hours that would result. */
export interface Block { code: BlockCode; hours?: number }
