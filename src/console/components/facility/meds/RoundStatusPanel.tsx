import { ListChecks } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRoundStatus } from "../../../hooks/facility/medQueries";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { ROUND_DAY_OFFSETS, roundColumns, roundDays } from "../../../lib/facility/rounds";
import { localDay } from "../../../lib/format";
import type { Facility } from "../../../types/facility";
import type { RoundStatus } from "../../../types/facilityRounds";
import { Segment } from "../../ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../ui/states";
import { MedsNotice, RefreshButton, UnitFilter } from "./MedsBits";
import { RoundGrid } from "./RoundGrid";
import { RoundSummary } from "./RoundSummary";

const DAY_LABELS = ["yesterday", "today", "tomorrow"] as const;

/** "Tur durumu" of `/console/meds` (CARE-HOME-API §11.11a): how the rounds of a day stand, unit by unit. Numbers only. */
export function RoundStatusPanel({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone } = useOrgScope();
  const now = useNow();
  const [unitId, setUnitId] = useState<string | null>(null);
  /* Days from the facility's today. Today is asked without a day, so the server's own today answers. */
  const [offset, setOffset] = useState(0);
  const [knownToday, setKnownToday] = useState<string | null>(null);
  const today = knownToday ?? localDay(now, timeZone);
  const days = roundDays(today);
  const day = offset === 0 ? null : (days[ROUND_DAY_OFFSETS.indexOf(offset)] ?? null);
  const status = useRoundStatus(orgId, facility.id, unitId, day);
  /* The facility's today is the server's (its timezone may differ from the organisation's). */
  if (status.data && status.data.today !== knownToday) setKnownToday(status.data.today);
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.meds.rounds.title")}>
      <div className="pc-panel__bar">
        <div className="pc-filters">
          <UnitFilter id="rounds-unit" facilityId={facility.id} value={unitId} onChange={setUnitId} />
          <Segment
            label={t("facility.meds.rounds.dayLabel")}
            value={String(offset)}
            options={ROUND_DAY_OFFSETS.map((value, index) => ({ value: String(value), label: t(`facility.meds.rounds.day.${DAY_LABELS[index] ?? "today"}`) }))}
            onChange={(value) => setOffset(Number(value))}
          />
        </div>
        <RefreshButton isBusy={status.isFetching} onRefresh={() => void status.refetch()} />
      </div>
      <MedsNotice />
      {status.error ? (
        <LoadError error={status.error} onRetry={() => void status.refetch()} />
      ) : !status.data ? (
        <LoadingState />
      ) : (
        <RoundBody status={status.data} isOneUnit={unitId !== null} />
      )}
    </section>
  );
}

function RoundBody({ status, isOneUnit }: { status: RoundStatus; isOneUnit: boolean }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const head = (
    <header className="pc-mar__head">
      <h2 className="pc-meds__title">{format.weekday(status.day)}, {format.day(status.day)}</h2>
      <p className="pc-caption pc-num">{t("facility.meds.mar.grace", { count: status.roundGraceMin })}</p>
    </header>
  );
  if (status.units.length === 0) {
    return <div className="pc-mar__body">{head}<EmptyState icon={ListChecks} title={t("facility.meds.rounds.emptyUnitsTitle")} body={t(isOneUnit ? "facility.meds.rounds.emptyUnit" : "facility.meds.rounds.emptyUnitsBody")} /></div>;
  }
  if (roundColumns(status).length === 0) {
    return <div className="pc-mar__body">{head}<EmptyState icon={ListChecks} title={t("facility.meds.rounds.emptyRoundsTitle")} body={t("facility.meds.rounds.emptyRoundsBody")} /></div>;
  }
  return (
    <div className="pc-mar__body">
      {head}
      <RoundSummary status={status} />
      <RoundGrid status={status} />
      <div className="pc-rounds__notes">
        <p className="pc-caption">{t("facility.meds.rounds.scopeNote")}</p>
        <p className="pc-caption">{t("facility.meds.rounds.derivedNote", { count: status.roundGraceMin })}</p>
        <p className="pc-caption">{t("facility.meds.rounds.recordHint")}</p>
      </div>
    </div>
  );
}
