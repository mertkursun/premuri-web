import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SUGGEST_NS } from "../i18n/ns";
import { createFormatter, addDays } from "../lib/format";
import type { Item } from "../lib/suggest/items";
import { localTime } from "../lib/schedule/zoned";
import type { RosterInputs } from "../lib/suggest/types";

/** Names and times of a draft, in the time zone the inputs were read in. */
export function useSuggestText(inputs: RosterInputs) {
  const { t, i18n } = useTranslation(SUGGEST_NS);
  const format = useMemo(() => createFormatter(i18n.language, inputs.timeZone), [i18n.language, inputs.timeZone]);
  const member = (id: string | null): string => inputs.staff.find((item) => item.memberId === id)?.name ?? t("draft.gone");
  const target = (id: string): string => (inputs.mode === "home" ? inputs.patients : inputs.units).find((item) => item.id === id)?.name ?? "…";
  const hours = (span: { start: number; end: number }): string =>
    `${localTime(new Date(span.start), inputs.timeZone)}–${localTime(new Date(span.end), inputs.timeZone)}`;
  const label = (item: Item): string => {
    const key = item.kind === "draft" ? "draft.label" : item.kind === "empty" ? "draft.emptyLabel" : "draft.recordedLabel";
    return t(key, { who: member(item.memberId), hours: hours(item), target: target(item.targetId) });
  };
  const range = `${format.day(inputs.weekStart)} – ${format.day(addDays(inputs.weekStart, 6))}`;
  const userOf = (memberId: string | null): string | null => inputs.staff.find((item) => item.memberId === memberId)?.userId ?? null;
  return { t, format, member, target, hours, label, range, userOf, timeZone: inputs.timeZone };
}

export type SuggestText = ReturnType<typeof useSuggestText>;
