import { useTranslation } from "react-i18next";
import { dayTotals } from "../../../lib/facility/rounds";
import { ROUND_MAIN_KEYS, type RoundStatus } from "../../../types/facilityRounds";
import { ROUND_COUNT_ICON } from "./roundIcons";
import { StackedBar } from "./StackedBar";

/** The day at a glance: one tile per dose state and the day's bar. Sums of the grid below, nothing new is asked. */
export function RoundSummary({ status }: { status: RoundStatus }) {
  const { t } = useTranslation("console");
  const totals = dayTotals(status);
  return (
    <section className="pc-roundsum" aria-label={t("facility.meds.rounds.summaryLabel")}>
      <dl className="pc-roundsum__tiles">
        {ROUND_MAIN_KEYS.map((id) => {
          const Icon = ROUND_COUNT_ICON[id];
          return (
            <div key={id} className="pc-stat" data-state={id} data-zero={totals[id] === 0 ? "" : undefined}>
              <dt>
                <Icon size={16} aria-hidden="true" />
                {t(`facility.meds.rounds.kpi.${id}`)}
              </dt>
              <dd className="pc-figure pc-num">{totals[id]}</dd>
            </div>
          );
        })}
      </dl>
      <div className="pc-roundsum__day">
        <p className="pc-caption">{t("facility.meds.rounds.dayBar")}</p>
        <StackedBar counts={totals} size="lg" />
      </div>
    </section>
  );
}
