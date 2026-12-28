import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Named } from "../../hooks/useInspection";
import { AI_NS } from "../../i18n/ns";
import { hasFigures, ruleName, type InspectionRow } from "../../lib/inspection/model";
import type { SectionType } from "../../lib/inspection/rules";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { Button } from "../ui/Button";
import { StatusChip } from "./StatusChip";

interface RowProps {
  row: InspectionRow;
  type: SectionType;
  scope: string;
  nameOf: (type: "patient" | "member", id: string) => Named | null;
  listHref: string | null;
  id: string;
}

export function InspectionRowView({ row, type, scope, nameOf, listHref, id }: RowProps) {
  const { t } = useTranslation(AI_NS);
  const [isOpen, setIsOpen] = useState(false);
  const name = ruleName(t, row.rule, type);
  const rest = row.sampleTotal - row.sampleIds.length;
  const hasRecords = row.sampleType !== null && row.sampleIds.length > 0;
  return (
    <>
      <tr role="row">
        <th scope="row" role="rowheader">
          {name}
          {row.rule === "training" ? <span className="pc-caption pc-inspect__note">{t("inspection.trainingNote")}</span> : null}
        </th>
        <td role="cell" data-label={t("inspection.status")}><StatusChip status={row.status} /></td>
        <td role="cell" data-label={t(row.status === "info" ? "inspection.value" : "inspection.ratio")} className="pc-num">{hasFigures(row) ? `${row.count} / ${row.total}` : "—"}</td>
        <td role="cell" data-label={t("inspection.scope")}>{scope}</td>
        <td role="cell" className="pc-inspect__action">
          {hasRecords ? (
            <Button variant="outline" size="sm" className="pc-noprint" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} aria-label={t(isOpen ? "inspection.hideFor" : "inspection.showFor", { rule: name })} onClick={() => setIsOpen(!isOpen)}>
              {t(isOpen ? "inspection.hide" : "inspection.show")}
            </Button>
          ) : null}
          {row.rule === "service_statement" ? (
            <ConsoleLink className="pc-link pc-noprint" to={PATHS.reports} aria-label={t("inspection.toReportsName")}>{t("inspection.toReports")}</ConsoleLink>
          ) : null}
        </td>
      </tr>
      {isOpen && row.sampleType ? (
        <tr role="row" className="pc-inspect__records" id={id}>
          <td role="cell" colSpan={5}>
            <ul>
              {row.sampleIds.map((sampleId) => {
                const item = nameOf(row.sampleType as "patient" | "member", sampleId);
                return (
                  <li key={sampleId}>
                    {item?.href ? <ConsoleLink className="pc-link" to={item.href}>{item.name}</ConsoleLink> : <span>{item?.name ?? t("inspection.unreadable")}</span>}
                  </li>
                );
              })}
            </ul>
            {rest > 0 ? (
              <p className="pc-caption">
                {t("inspection.morePatient", { count: rest })}
                {listHref ? <> · <ConsoleLink className="pc-link" to={listHref}>{t("inspection.toList")}</ConsoleLink></> : null}
              </p>
            ) : null}
          </td>
        </tr>
      ) : null}
    </>
  );
}
