import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { Named } from "../../hooks/useInspection";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { sectionName, type InspectionRow, type InspectionSection } from "../../lib/inspection/model";
import { FACILITY_PATHS } from "../../routes/facilityPaths";
import { PATHS, withQuery } from "../../routes/paths";
import { canManageStaff } from "../../lib/staffModel";
import { InspectionRowView } from "./InspectionRowView";

interface PanelProps {
  section: InspectionSection;
  scopeText: (row: InspectionRow) => string;
  nameOf: (type: "patient" | "member", id: string) => Named | null;
}

/** One kind of work: a table on a wide screen, one card per check on a narrow one (the roles keep it a table). */
export function InspectionPanel({ section, scopeText, nameOf }: PanelProps) {
  const { t } = useTranslation(AI_NS);
  const { role } = useOrgScope();
  const titleId = useId();
  const listHref = (row: InspectionRow): string | null => {
    if (row.sampleType === "member") return canManageStaff(role) ? withQuery(FACILITY_PATHS.unitStaff, { facility: section.facilityId }) : null;
    return section.type === "home" ? withQuery(PATHS.home, { view: "manage" }) : withQuery(FACILITY_PATHS.residents, { facility: section.facilityId });
  };
  return (
    <section className="pc-card pc-inspect__panel" aria-labelledby={titleId}>
      <h2 id={titleId} className="pc-subtitle">{sectionName(t, section)}</h2>
      <table role="table" className="pc-table pc-inspect__table" aria-labelledby={titleId}>
        <thead role="rowgroup">
          <tr role="row">
            {(["check", "status", "ratio", "scope", "records"] as const).map((key) => <th key={key} role="columnheader" scope="col">{t(`inspection.${key}`)}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {section.rows.map((row) => (
            <InspectionRowView key={row.rule} id={`${titleId}-${row.rule}`} row={row} type={section.type} scope={scopeText(row)} nameOf={nameOf} listHref={listHref(row)} />
          ))}
        </tbody>
      </table>
    </section>
  );
}
