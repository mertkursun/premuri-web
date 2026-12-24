import { Check, CircleMinus, Clock, Hourglass, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { sortDoses, summarizeDoses } from "../../lib/detailModel";
import type { DoseStatus, GroupDose } from "../../types/org";
import { Ring } from "../ui/Ring";

const ICONS: Record<DoseStatus, LucideIcon> = { given: Check, declined: CircleMinus, late: Clock, pending: Hourglass };

/** The night panel: dark in both themes; ring, count and every dose of today. No percentage. */
export function DosePanel({ doses }: { doses: readonly GroupDose[] }) {
  const { t } = useTranslation("console");
  const { given, planned, next } = summarizeDoses(doses);
  return (
    <section className="pc-night" aria-label={t("detail.doses")}>
      <div className="pc-night__ring">
        <Ring value={given} total={planned} size={150} stroke={12} />
        <p className="pc-night__count pc-num" aria-label={t("overview.dosesLabel", { given, planned })}>
          {planned > 0 ? t("overview.doses", { given, planned }) : t("common.none")}
        </p>
      </div>
      <div className="pc-night__list">
        <div className="pc-night__head">
          <h2 className="pc-subtitle">{t("detail.doses")}</h2>
          {next ? <p className="pc-num">{t("detail.nextDose", { time: next })}</p> : null}
        </div>
        {doses.length === 0 ? (
          <p className="pc-night__muted">{t("detail.noDoses")}</p>
        ) : (
          <ul>
            {sortDoses(doses).map((dose) => {
              const Icon = ICONS[dose.status];
              return (
                <li key={`${dose.medicationId}-${dose.time}`} className={`pc-dose pc-dose--${dose.status}`}>
                  <span className="pc-num">{dose.time}</span>
                  <span className="pc-dose__name">{dose.name}</span>
                  <span className="pc-dose__status">
                    <Icon size={16} aria-hidden="true" />
                    {t(`detail.dose.${dose.status}`)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
