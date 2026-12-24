import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { localDay } from "../lib/format";
import { createDayLabels } from "../lib/schedule/labels";
import { findOverlap } from "../lib/schedule/week";
import type { OrgError } from "../services/errors";
import type { OrgShift, ShiftInput } from "../types/org";
import type { ScheduleData } from "./useSchedule";
import { useOrgScope } from "./useOrgScope";
import { useStaffNames } from "./useStaffNames";

/** Sentences about shifts, shared by the grid, the dialogs and the copy result. */
export function useShiftText(data: Pick<ScheduleData, "shifts" | "patientName" | "recordName"> | null) {
  const { t, i18n } = useTranslation("console");
  const { timeZone, format } = useOrgScope();
  const names = useStaffNames();
  const labels = useMemo(() => createDayLabels(i18n.language), [i18n.language]);
  const hours = (span: Pick<ShiftInput, "startsAt" | "endsAt">) => t("visit.range", { from: format.time(span.startsAt), to: format.time(span.endsAt) });
  const dayOf = (span: Pick<ShiftInput, "startsAt">) => localDay(new Date(span.startsAt), timeZone);
  const patient = (groupId: string) => data?.patientName(groupId) ?? t("schedule.unknownPatient");
  /** Names of a shift's people as far as they are on record, also after the group left or the account was deleted. */
  const patientOf = (shift: OrgShift) => (shift.groupId !== null ? data?.patientName(shift.groupId) : null) ?? (shift.orgPatientId !== null ? data?.recordName(shift.orgPatientId) : null) ?? t("schedule.unknownPatient");
  const caregiverOf = (shift: OrgShift) => {
    if (shift.caregiverUserId !== null) return names.byUser(shift.caregiverUserId, shift.caregiverName);
    return shift.caregiverName === null ? t("schedule.goneCarer") : t("schedule.goneCarerNamed", { name: shift.caregiverName });
  };
  /** Why a write failed; an overlap names the other shift when this week's data knows it. */
  const failure = (error: OrgError, input: ShiftInput, ignoreId: string | null, known: readonly OrgShift[] = data?.shifts ?? []) => {
    const other = error.code === "ORG_SHIFT_OVERLAP" ? findOverlap(input, known, ignoreId) : null;
    return other ? t("schedule.overlap", { caregiver: names.byUser(input.caregiverUserId), patient: patientOf(other), hours: hours(other) }) : t(error.messageKey);
  };
  return { labels, hours, dayOf, patient, patientOf, caregiverOf, failure, caregiver: (userId: string) => names.byUser(userId) };
}
export type ShiftText = ReturnType<typeof useShiftText>;
