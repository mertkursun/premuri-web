import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { effectiveCapabilities } from "../../lib/facility/staff";
import { CLINICAL_TITLES, type ClinicalTitle, type StaffCapabilityRow, type StaffTitle, type Unit, type UnitStaffLink } from "../../types/facility";
import { CapabilityChips } from "./CapabilityChips";

export interface StaffRow { memberId: string; name: string }
interface UnitStaffGridProps {
  rows: readonly StaffRow[];
  units: readonly Unit[];
  links: readonly UnitStaffLink[];
  titles: readonly StaffTitle[];
  capabilities: readonly StaffCapabilityRow[];
  /** Owner and manager: titles and capabilities. Everybody on this page may assign (the server checks the scope). */
  canManage: boolean;
  isBusy: boolean;
  onToggle: (row: StaffRow, unit: Unit, isAssigned: boolean) => void;
  onTitle: (row: StaffRow, title: ClinicalTitle | null) => void;
  onCapabilities: (row: StaffRow) => void;
}

/** Staff × units (DESIGN-CARE-HOME §6.19): a check box per unit, the clinical title and the capabilities of each person. */
export function UnitStaffGrid({ rows, units, links, titles, capabilities, canManage, isBusy, onToggle, onTitle, onCapabilities }: UnitStaffGridProps) {
  const { t } = useTranslation("console");
  const titleOf = (memberId: string) => titles.find((item) => item.memberId === memberId)?.title ?? null;
  return (
    <div className="pc-table-scroll">
      <table className="pc-table pc-staffgrid">
        <caption className="pc-sr">{t("facility.menu.unitStaff")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("facility.staff.columns.person")}</th>
            <th scope="col">{t("facility.staff.columns.title")}</th>
            <th scope="col">{t("facility.staff.columns.capabilities")}</th>
            {units.map((unit) => (
              <th key={unit.id} scope="col" className="pc-staffgrid__unit">{unit.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const title = titleOf(row.memberId);
            const own = effectiveCapabilities(capabilities.find((item) => item.memberId === row.memberId), title);
            return (
              <tr key={row.memberId}>
                <th scope="row"><span className="pc-cell-name">{row.name}</span></th>
                <td>
                  {canManage ? (
                    <span className="pc-filterselect__frame pc-inlineselect">
                      <select aria-label={t("facility.staff.titleOf", { name: row.name })} value={title ?? ""} disabled={isBusy} onChange={(event) => onTitle(row, CLINICAL_TITLES.find((item) => item === event.target.value) ?? null)}>
                        <option value="">{t("facility.title.none")}</option>
                        {CLINICAL_TITLES.map((item) => (
                          <option key={item} value={item}>{t(`facility.title.${item}`)}</option>
                        ))}
                      </select>
                      <ChevronDown size={16} aria-hidden="true" />
                    </span>
                  ) : (
                    t(title ? `facility.title.${title}` : "facility.title.none")
                  )}
                </td>
                <td>
                  <div className="pc-capcell">
                    <CapabilityChips capabilities={own.capabilities} />
                    {canManage ? (
                      <button type="button" className="pc-link" onClick={() => onCapabilities(row)} aria-label={t("facility.staff.capabilities.editOf", { name: row.name })}>
                        {t("facility.staff.capabilities.edit")}
                      </button>
                    ) : null}
                  </div>
                </td>
                {units.map((unit) => {
                  const isAssigned = links.some((link) => link.unitId === unit.id && link.memberId === row.memberId);
                  return (
                    <td key={unit.id} className="pc-staffgrid__unit">
                      <input type="checkbox" className="pc-gridcheck" checked={isAssigned} disabled={isBusy} aria-label={t("facility.staff.assignLabel", { name: row.name, unit: unit.name })} onChange={() => onToggle(row, unit, isAssigned)} />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
