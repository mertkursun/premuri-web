import { ChevronRight, CircleAlert, ClipboardList, Siren } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { rowHref, toneOf, type BriefingRow, type BriefingSection } from "../../lib/briefingModel";
import { itemKey, sectionTitle } from "../../lib/briefingWords";
import { AI_NS } from "../../i18n/ns";
import { ConsoleLink } from "../../routes/Redirect";

const ICONS = { sos: Siren, warning: CircleAlert, info: ClipboardList } as const;

function Row({ row }: { row: BriefingRow }) {
  const { t } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const tone = toneOf(row.code);
  const Icon = ICONS[tone];
  const label = t(itemKey(row), { count: row.count });
  const name = row.oldestAt ? t(row.count === 1 ? "briefing.startedOne" : "briefing.since", { label, ago: format.ago(row.oldestAt) }) : label;
  return (
    <li>
      <ConsoleLink className="pc-softrow pc-briefing__row" data-tone={tone} to={rowHref(row.code, row.kind, row.facilityId) ?? ""} aria-label={name}>
        <span className="pc-softrow__icon" aria-hidden="true"><Icon size={18} /></span>
        <span className="pc-briefing__label pc-num">{label}</span>
        <ChevronRight size={18} aria-hidden="true" />
      </ConsoleLink>
    </li>
  );
}

/** One list per kind of work; headings only where there is more than one to tell apart. */
export function BriefingRows({ sections, hasHeadings }: { sections: readonly BriefingSection[]; hasHeadings: boolean }) {
  const { t } = useTranslation(AI_NS);
  return (
    <>
      {sections.map((section) => (
        <div key={`${section.facilityId ?? "home"}:${section.kind}`} className="pc-briefing__section">
          {hasHeadings ? <h3 className="pc-briefing__heading">{sectionTitle(t, section)}</h3> : null}
          <ul>
            {section.rows.map((row) => <Row key={row.code} row={row} />)}
          </ul>
        </div>
      ))}
    </>
  );
}
