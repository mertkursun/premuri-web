import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { markIncidentMissing } from "../../../services/facility/incidentSuggestions";
import { isDemoRefusal } from "../../../services/errors";
import type { MarkMissingResult } from "../../../types/facilityG2bIncidents";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { OrgErrorNotice } from "../../ui/states";
import { ConfirmDialog } from "../ConfirmDialog";

interface MissingStatusActionProps {
  incidentId: string;
  /** The status change asked together with the incident did not go through: said here, with a way to try again. */
  hasFailed?: boolean;
}

/** An open incident of the kind "missing": a person may set the resident's status to "missing". Never by itself. */
export function MissingStatusAction({ incidentId, hasFailed = false }: MissingStatusActionProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [isAsking, setIsAsking] = useState(false);
  const [outcome, setOutcome] = useState<MarkMissingResult["status"] | null>(null);
  const [isFailed, setIsFailed] = useState(hasFailed);
  const { run, isPending, error } = useOrgAction();
  /* The residents of every facility: the status is on their list. The incident itself gets a new update card. */
  const refresh = [facilityKeys.incident(orgId, incidentId), ["pc", "org", orgId, "facility", "residents"]] as const;
  const mark = async () => {
    const result = await markIncidentMissing(incidentId);
    if (result.ok) {
      setOutcome(result.data.status);
      setIsFailed(false);
    }
    return result;
  };
  if (outcome) return <Notice tone={outcome === "ok" ? "success" : "info"}>{t(`facility.g2bIncidents.missing.${outcome}`)}</Notice>;
  return (
    <section className="pc-g2-section" aria-label={t("facility.g2bIncidents.missing.title")}>
      {isFailed ? (
        <Notice tone="error" action={<Button size="sm" variant="outline" isLoading={isPending} onClick={() => void run(mark, refresh)}>{t("common.retry")}</Button>}>
          {t(isDemoRefusal(error) ? error.messageKey : "facility.g2bIncidents.missing.failed")}
        </Notice>
      ) : (
        <div className="pc-g2b-row">
          <p className="pc-caption">{t("facility.g2bIncidents.missing.hint")}</p>
          <Button size="sm" variant="outline" onClick={() => setIsAsking(true)}>{t("facility.g2bIncidents.missing.action")}</Button>
        </div>
      )}
      {isFailed && error && !isDemoRefusal(error) ? <OrgErrorNotice error={error} /> : null}
      {isAsking ? (
        <ConfirmDialog title={t("facility.g2bIncidents.missing.confirmTitle")} confirmLabel={t("facility.g2bIncidents.missing.action")} refresh={refresh} onConfirm={mark} onClose={() => setIsAsking(false)}>
          <p>{t("facility.g2bIncidents.missing.confirmBody")}</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
