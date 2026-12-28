import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../../auth/orgContext";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { SUGGEST_NS } from "../../i18n/ns";
import { addDays } from "../../lib/format";
import { defaultCounts, facilityDemand, homeDemand, patientsInScope, type Demand, type Sample, type Scope } from "../../lib/suggest/demand";
import { createPlan, type Plan } from "../../lib/suggest/plan";
import type { RosterInputs } from "../../lib/suggest/types";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchRosterInputs } from "../../services/rosterInputs";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { LoadingState } from "../ui/states";
import { CountSteppers } from "./CountSteppers";
import { HomeFields } from "./HomeFields";

export interface SuggestTarget { weekStart: string; facilityId: string | null; unitId: string | null }
const MAX_STAFF = 200;

interface Props { target: SuggestTarget; onClose: () => void; onReady: (plan: Plan) => void; onTemplates?: () => void }

/** The preparation window: reads the facts once, asks what to fill and builds the draft in memory. */
export function SuggestDialog({ target, onClose, onReady, onTemplates }: Props) {
  const { t, i18n } = useTranslation(SUGGEST_NS);
  const { orgId, format } = useOrgScope();
  const { selectedOrgId } = useOrg();
  const inputs = useQuery<RosterInputs, OrgError>({
    queryKey: ["pc", "org", selectedOrgId, "rosterInputs", target.weekStart, target.facilityId],
    queryFn: () => orThrow(fetchRosterInputs(orgId, target.weekStart, target.facilityId)),
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  const title = t("dialog.title", { range: `${format.day(target.weekStart)} – ${format.day(addDays(target.weekStart, 6))}` });
  const cancel = <Button variant="ghost" onClick={onClose}>{i18n.t("common.cancel", { ns: "console" })}</Button>;
  const failed = inputs.error;
  if (!inputs.data) {
    return (
      <Dialog title={title} onClose={onClose} isWide>
        {failed ? <p role="alert" className="pc-caption">{failed.dbCode === "PGRST202" || failed.dbCode === "42883" ? t("unavailable") : failed.code === "NOT_ALLOWED" ? t("dialog.notAllowed") : t("dialog.failed")}</p> : <><LoadingState /><p className="pc-caption pc-center">{t("dialog.loading")}</p></>}
        <div className="pc-dialog__actions">
          {cancel}
          {failed && failed.code !== "NOT_ALLOWED" ? <Button onClick={() => void inputs.refetch()}>{i18n.t("common.retry", { ns: "console" })}</Button> : null}
        </div>
      </Dialog>
    );
  }
  return <Dialog title={title} onClose={onClose} isWide><Setup inputs={inputs.data} unitId={target.unitId} cancel={cancel} onReady={onReady} onTemplates={onTemplates} /></Dialog>;
}

interface SetupProps { inputs: RosterInputs; unitId: string | null; cancel: React.ReactNode; onReady: (plan: Plan) => void; onTemplates?: () => void }

function Setup({ inputs, unitId, cancel, onReady, onTemplates }: SetupProps) {
  const { t } = useTranslation(SUGGEST_NS);
  const { role } = useOrgScope();
  const now = useNow().getTime();
  const isHome = inputs.mode === "home";
  const [sample, setSample] = useState<Sample>("lastWeek");
  const [scope, setScope] = useState<Scope>({ teamId: null, area: null });
  const [counts, setCounts] = useState(() => (unitId ? defaultCounts(inputs, unitId) : {}));
  const demand: Demand = isHome ? homeDemand(inputs, sample, scope, now) : facilityDemand(inputs, unitId ?? "", counts, now);
  const ids = new Set(isHome ? patientsInScope(inputs, scope).map((patient) => patient.id) : [unitId ?? ""]);
  const staff = inputs.staff.filter((member) => (isHome ? member.patientIds : member.unitIds).some((id) => ids.has(id))).length;
  const hasNoTemplates = !isHome && inputs.templates.length === 0;
  const problem = hasNoTemplates ? "dialog.noTemplates" : staff === 0 ? "dialog.noStaff" : staff > MAX_STAFF ? "dialog.tooMany"
    : demand.slots.length > 0 ? null : demand.covered === 0 && isHome ? "dialog.noSample" : "dialog.nothing";
  return (
    <form className="pc-suggest-form" onSubmit={(event) => { event.preventDefault(); if (!problem) onReady(createPlan(inputs, demand)); }}>
      {isHome ? <HomeFields inputs={inputs} sample={sample} scope={scope} onSample={setSample} onScope={setScope} isOwnScope={role === "coordinator"} /> : null}
      {!isHome && unitId && !hasNoTemplates ? <CountSteppers inputs={inputs} unitId={unitId} counts={counts} onCounts={setCounts} /> : null}
      {!isHome && role === "coordinator" ? <p className="pc-caption">{t("dialog.ownUnits")}</p> : null}
      <p className="pc-suggest-summary pc-num" role="status">
        {t(isHome ? "dialog.summary" : "dialog.summaryUnit", { total: demand.slots.length + demand.covered, recorded: demand.covered, open: demand.slots.length, staff })}
      </p>
      {problem ? <p className="pc-caption">{t(problem)}</p> : null}
      <div className="pc-dialog__actions">
        {cancel}
        {hasNoTemplates && onTemplates ? <Button variant="outline" onClick={onTemplates}>{t("dialog.openTemplates")}</Button> : null}
        <Button type="submit" disabled={problem !== null}>{t("dialog.prepare")}</Button>
      </div>
    </form>
  );
}
