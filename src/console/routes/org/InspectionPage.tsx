import { CircleCheck, ListChecks } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { InspectionActions } from "../../components/inspection/InspectionActions";
import { InspectionPanel } from "../../components/inspection/InspectionPanel";
import { PickSelect } from "../../components/facility/PickSelect";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { EmptyState, LoadError } from "../../components/ui/states";
import { useInspection, useInspectionNames } from "../../hooks/useInspection";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useOrg } from "../../auth/orgContext";
import { AI_NS } from "../../i18n/ns";
import { facilitiesOf, gapCount, isEmptyMonth, monthName, monthOptions, sectionKey, sectionName, type InspectionRow } from "../../lib/inspection/model";
import { RULESET_VERSION } from "../../lib/inspection/rules";
import { canManageStaff } from "../../lib/staffModel";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

const todayIn = (timeZone: string): string => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/** `/console/inspection`: what the records show as missing, per kind of work (DESIGN-CONSOLE-AI §4). No model, no verdict. */
export function InspectionPage() {
  const { t, i18n } = useTranslation(AI_NS);
  const { orgId, role, timeZone, format } = useOrgScope();
  const { selected } = useOrg();
  const { path, query } = useConsoleLocation();
  const months = monthOptions(todayIn(timeZone));
  const thisMonth = months[0] ?? "";
  const month = months.find((item) => item === query.get("month")) ?? thisMonth;
  const inspection = useInspection(orgId, month);
  const { nameOf, isNaming } = useInspectionNames(PATHS.patients, canManageStaff(role) ? PATHS.staff : null);
  const paper = useRef<HTMLDivElement>(null);
  const [printedAt, setPrintedAt] = useState<string | null>(null);
  const locale = i18n.language.startsWith("tr") ? "tr" : "en";

  const all = inspection.data?.sections ?? [];
  const facilities = facilitiesOf(all);
  const chosen = facilities.find((facility) => facility.id === query.get("facility"));
  const sections = chosen ? all.filter((section) => section.facilityId === chosen.id) : all;
  const set = (next: { month?: string; facility?: string | null }) => {
    const nextMonth = next.month ?? month;
    goTo(withQuery(path, { month: nextMonth === thisMonth ? null : nextMonth, facility: next.facility === undefined ? (chosen?.id ?? null) : next.facility }), { replace: true });
  };
  const scopeText = (row: InspectionRow) => (row.scope === "now" ? t("inspection.now") : monthName(month, locale));
  const gaps = gapCount(sections);

  return (
    <div className="pc-stack pc-inspect pc-report" ref={paper}>
      {role === "coordinator" ? <p className="pc-caption">{t("inspection.coordinator")}</p> : null}
      <div className="pc-pagebar pc-noprint">
        <div className="pc-actions pc-inspect__filters">
          <PickSelect id="inspection-month" label={t("inspection.month")} value={month} options={months.map((value) => ({ value, label: monthName(value, locale) }))} onChange={(value) => set({ month: value })} />
          {all.length > 1 ? (
            <PickSelect
              id="inspection-facility"
              label={t("inspection.facility")}
              value={chosen?.id ?? ""}
              options={[{ value: "", label: t("inspection.allFacilities") }, ...facilities.map((facility) => ({ value: facility.id, label: facility.name }))]}
              onChange={(value) => set({ facility: value || null })}
            />
          ) : null}
        </div>
        <InspectionActions sections={sections} month={month} paper={paper} scopeText={scopeText} nameOf={nameOf} isNaming={isNaming} onPrint={() => flushSync(() => setPrintedAt(new Date().toISOString()))} />
      </div>
      <div className="pc-inspect__paperhead">
        <p>{t("inspection.orgLine", { name: selected?.orgName ?? "" })}</p>
        <p>{t("inspection.monthLine", { month: monthName(month, locale) })}</p>
        <p>{t("inspection.facilityLine", { name: chosen ? (sections.length === 1 && sections[0] ? sectionName(t, sections[0]) : chosen.name) : t("inspection.allFacilities") })}</p>
        {printedAt ? <p>{t("inspection.printedLine", { time: format.dateTime(printedAt) })}</p> : null}
      </div>
      <Notice tone="info">{t("inspection.disclaimer", { version: RULESET_VERSION })}</Notice>
      {inspection.error && !inspection.data ? (
        <LoadError error={inspection.error} onRetry={() => void inspection.refetch()} />
      ) : !inspection.data ? (
        <p className="pc-caption" role="status">{t("inspection.loading")}</p>
      ) : sections.length === 0 ? (
        role === "coordinator" ? (
          <EmptyState icon={ListChecks} title={t("inspection.noUnit")} body={t("inspection.noUnitBody")} />
        ) : (
          <EmptyState icon={ListChecks} title={t("inspection.empty")} body={t("inspection.emptyBody")} />
        )
      ) : (
        <>
          {month !== thisMonth && isEmptyMonth(sections) ? (
            <Notice tone="warning" action={<Button variant="outline" size="sm" onClick={() => set({ month: thisMonth })}>{t("inspection.thisMonth")}</Button>}>
              {t("inspection.noRecords", { month: monthName(month, locale) })}
            </Notice>
          ) : null}
          {gaps > 0 ? (
            <p className="pc-card pc-inspect__total"><span className="pc-figure">{format.number(gaps)}</span> <span>{t("inspection.gaps", { count: gaps })}</span></p>
          ) : month === thisMonth || !isEmptyMonth(sections) ? (
            <div className="pc-card">
              <EmptyState icon={CircleCheck} tone="success" title={t("inspection.allClear")} body={t("inspection.allClearBody")} />
            </div>
          ) : null}
          {sections.map((section) => <InspectionPanel key={sectionKey(section)} section={section} scopeText={scopeText} nameOf={nameOf} />)}
        </>
      )}
    </div>
  );
}
