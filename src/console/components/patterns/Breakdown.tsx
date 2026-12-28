import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SUGGEST_NS } from "../../i18n/ns";
import { onLinkClick } from "../../routes/location";
import type { PatternRow } from "../../services/patterns";

interface Props { title: string; rows: readonly PatternRow[]; nameOf: (row: PatternRow) => string; hrefOf?: (key: string) => string | null }

/** A ranked list as a real table; the bar only repeats the number. */
export function Breakdown({ title, rows, nameOf, hrefOf }: Props) {
  const { t } = useTranslation(SUGGEST_NS);
  if (rows.length === 0) return null;
  const top = Math.max(...rows.map((row) => row.count));
  return (
    <table className="pc-pattern-list">
      <caption>{title}</caption>
      <thead className="pc-sr"><tr><th scope="col">{title}</th><th scope="col" aria-hidden="true" /><th scope="col">{t("patterns.count")}</th></tr></thead>
      <tbody>
        {rows.map((row, index) => {
          const name = nameOf(row);
          const href = row.key && hrefOf ? hrefOf(row.key) : null;
          return (
            <tr key={row.key ?? row.name ?? index}>
              <th scope="row">{href ? <a className="pc-link" href={href} aria-label={t("patterns.open", { name })} onClick={(event) => onLinkClick(event, href)}>{name}<ChevronRight size={14} aria-hidden="true" /></a> : name}</th>
              <td className="pc-pattern-list__bar" aria-hidden="true"><span style={{ width: `${(row.count / top) * 100}%` }} /></td>
              <td className="pc-pattern-list__count pc-num">{row.count}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
