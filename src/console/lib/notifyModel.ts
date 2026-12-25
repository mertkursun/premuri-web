import type { ConsoleRole } from "../types/org";
import type { NotifyKind, NotifyRule, NotifyStep, NotifyTarget } from "../types/notify";

/** Pure rules of the notification screens (DESIGN-CONSOLE §14.4, §14.5); they repeat what the server checks so that a mistake is named before it is sent. */
export const MAX_STEPS = 3;
export const MAX_AFTER_MINUTES = 720;
export const MAX_TARGETS = 5;
/** Minutes a new step is set after the step before it. */
const NEW_STEP_GAP = 15;
const DEFAULT_DAILY_AT = "09:00";
/** First release: e-mail only. */
export const RULE_CHANNEL = "email";
/** Kinds without an alert row: a daily summary is the only form. */
const SUMMARY_ONLY: readonly NotifyKind[] = ["consent_change", "invite_expiring", "contract_ending"];
export const isSummaryOnly = (kind: NotifyKind): boolean => SUMMARY_ONLY.includes(kind);
/** Stock comes as a summary unless somebody sets a delay. */
const SUMMARY_FIRST: readonly NotifyKind[] = [...SUMMARY_ONLY, "stock_low"];

/** The targets the editor offers (decision 3: the on-call coordinator is not offered at all). */
export const EDITOR_TARGETS = ["coordinators", "managers", "owners"] as const satisfies readonly NotifyTarget[];
export const TARGET_ROLE: Partial<Record<NotifyTarget, ConsoleRole>> = { coordinators: "coordinator", managers: "manager", owners: "owner" };
/** The editor's choices for a rule: the three it offers, then any other target the stored rule already has. */
export const targetChoices = (rule: NotifyRule): NotifyTarget[] => [...EDITOR_TARGETS, ...rule.targets.filter((target) => !(EDITOR_TARGETS as readonly NotifyTarget[]).includes(target))];

const rule = (kind: NotifyKind, step: NotifyStep, targets: NotifyTarget[], afterMinutes: number | null): NotifyRule => ({
  kind, step, targets, channel: RULE_CHANNEL, mode: afterMinutes === null ? "daily" : "delay", afterMinutes: afterMinutes ?? 0, dailyAt: afterMinutes === null ? DEFAULT_DAILY_AT : null, ignoresQuietHours: kind === "sos",
});
/** The rules `org_seed_notify_rules` gives a new organization. */
export const DEFAULT_RULES: readonly NotifyRule[] = [
  rule("sos", 1, ["coordinators"], 0), rule("sos", 2, ["managers"], 10), rule("sos", 3, ["owners"], 30),
  rule("visit_missed", 1, ["coordinators"], 15), rule("visit_missed", 2, ["managers"], 60),
  rule("checkin_missed", 1, ["coordinators"], 15), rule("checkin_missed", 2, ["managers"], 60),
  rule("dose_late", 1, ["coordinators"], 15), rule("dose_late", 2, ["managers"], 60),
  rule("stock_low", 1, ["coordinators"], null), rule("consent_change", 1, ["coordinators", "managers"], null),
  rule("invite_expiring", 1, ["managers"], null), rule("contract_ending", 1, ["owners"], null),
];

export const ruleKey = (item: Pick<NotifyRule, "kind" | "step" | "channel">): string => `${item.kind}:${item.step}:${item.channel}`;
export const stepsOf = (rules: readonly NotifyRule[], kind: NotifyKind): NotifyRule[] => rules.filter((item) => item.kind === kind && item.channel === RULE_CHANNEL).sort((a, b) => a.step - b.step);
/** A summary is the only rule of its kind; otherwise up to three steps. */
export function canAddStep(rules: readonly NotifyRule[], kind: NotifyKind): boolean {
  const steps = stepsOf(rules, kind);
  return steps.length === 0 || (steps.length < MAX_STEPS && steps.every((item) => item.mode === "delay"));
}
/** The step a press on "add a step" opens the editor with; it is in no list until the editor is confirmed. */
export function nextStep(rules: readonly NotifyRule[], kind: NotifyKind): NotifyRule {
  const last = stepsOf(rules, kind).at(-1);
  if (!last) return rule(kind, 1, ["coordinators"], SUMMARY_FIRST.includes(kind) ? null : 0);
  return rule(kind, (last.step + 1) as NotifyStep, ["managers"], Math.min(MAX_AFTER_MINUTES, last.afterMinutes + NEW_STEP_GAP));
}
/** Puts the rule in place of the one with its key; a summary removes the other steps of its kind. */
export function putRule(rules: readonly NotifyRule[], next: NotifyRule): NotifyRule[] {
  const others = rules.filter((item) => ruleKey(item) !== ruleKey(next) && !(next.mode === "daily" && item.kind === next.kind && item.channel === next.channel));
  return [...others, next];
}
/** Removes a step and moves the later ones of its kind up, so that no gap is left. */
export function dropStep(rules: readonly NotifyRule[], kind: NotifyKind, step: NotifyStep): NotifyRule[] {
  return rules
    .filter((item) => !(item.kind === kind && item.step === step && item.channel === RULE_CHANNEL))
    .map((item) => (item.kind === kind && item.channel === RULE_CHANNEL && item.step > step ? { ...item, step: (item.step - 1) as NotifyStep } : item));
}

const sameRule = (a: NotifyRule, b: NotifyRule): boolean =>
  a.mode === b.mode && a.afterMinutes === b.afterMinutes && a.dailyAt === b.dailyAt && a.ignoresQuietHours === b.ignoresQuietHours && [...a.targets].sort().join() === [...b.targets].sort().join();
/** Steps that were added, removed or changed since the last save. */
export function changeCount(saved: readonly NotifyRule[], draft: readonly NotifyRule[]): number {
  const before = new Map(saved.map((item) => [ruleKey(item), item]));
  const after = new Map(draft.map((item) => [ruleKey(item), item]));
  return [...new Set([...before.keys(), ...after.keys()])].filter((key) => {
    const [a, b] = [before.get(key), after.get(key)];
    return !a || !b || !sameRule(a, b);
  }).length;
}

export interface OwnRuleProblem { code: "targets" | "range" | "time" | "summary"; kind: NotifyKind; step: NotifyStep }
export type RuleProblem = OwnRuleProblem | { code: "order"; kind: NotifyKind; step: NotifyStep; min: number };
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
/** What is wrong with one rule by itself. */
export function ruleProblem(item: NotifyRule): OwnRuleProblem | null {
  const at = { kind: item.kind, step: item.step };
  if (item.targets.length < 1 || item.targets.length > MAX_TARGETS) return { code: "targets", ...at };
  if (item.mode === "daily") return item.dailyAt && CLOCK.test(item.dailyAt) ? (item.step === 1 ? null : { code: "summary", ...at }) : { code: "time", ...at };
  if (isSummaryOnly(item.kind)) return { code: "summary", ...at };
  return Number.isInteger(item.afterMinutes) && item.afterMinutes >= 0 && item.afterMinutes <= MAX_AFTER_MINUTES ? null : { code: "range", ...at };
}
/** Everything `org_save_notify_rules` would refuse, with the step it is about: each rule, then each step later than the one before. */
export function ruleProblems(rules: readonly NotifyRule[]): RuleProblem[] {
  const own = rules.flatMap((item) => ruleProblem(item) ?? []);
  const order = [...new Set(rules.map((item) => item.kind))].flatMap((kind) => {
    const steps = stepsOf(rules, kind);
    return steps.flatMap((item, index): RuleProblem[] => {
      const before = steps[index - 1];
      return before && item.mode === "delay" && before.mode === "delay" && item.afterMinutes <= before.afterMinutes ? [{ code: "order", kind, step: item.step, min: before.afterMinutes + 1 }] : [];
    });
  });
  return [...own, ...order];
}

/** An open SOS passes over quiet hours whatever the stored rule says (`org_save_notify_rules` writes true for it). */
export const passesQuietHours = (item: Pick<NotifyRule, "kind" | "ignoresQuietHours">): boolean => item.kind === "sos" || item.ignoresQuietHours;

/** The longest quiet window `org_save_my_notify_prefs` takes (20270120000018). */
export const MAX_QUIET_HOURS = 16;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const minutesOf = (value: string): number => {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
};
/** The window may cross midnight: its length is counted forward from its start. */
export const quietMinutes = (from: string, to: string): number => (minutesOf(to) - minutesOf(from) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

export type QuietProblem = "half" | "same" | "long";
/** Both hours or neither, not the same hour, and no window longer than 16 hours (`org_save_my_notify_prefs`). */
export function quietProblem(from: string, to: string): QuietProblem | null {
  if ((from === "") !== (to === "")) return "half";
  if (from === "") return null;
  if (from === to) return "same";
  return quietMinutes(from, to) > MAX_QUIET_HOURS * MINUTES_PER_HOUR ? "long" : null;
}

/** Deliveries newer than the last "seen" come first in the answer, so the first `unread` rows are the new ones. */
export const isNewDelivery = (index: number, unread: number): boolean => index < unread;
export const BADGE_MAX = 9;
