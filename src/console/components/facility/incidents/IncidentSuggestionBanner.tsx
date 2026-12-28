import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useIncidentSuggestions } from "../../../hooks/facility/incidentSuggestionQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { IncidentSuggestion } from "../../../types/facilityG2bIncidents";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { IncidentSuggestionList } from "./IncidentSuggestionList";

interface IncidentSuggestionBannerProps { facilityId: string; onDraft: (suggestion: IncidentSuggestion) => void }

/**
 * "An incident is suggested for N dose conflicts" (§13.4). Nothing becomes an incident by itself: a person opens a draft
 * or says none is needed. Draws nothing with no suggestion, on a failure, and on a server without the function.
 */
export function IncidentSuggestionBanner({ facilityId, onDraft }: IncidentSuggestionBannerProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const suggestions = useIncidentSuggestions(orgId, facilityId);
  const [isOpen, setIsOpen] = useState(false);
  const rows = suggestions.data ?? [];
  if (rows.length === 0) return null;
  return (
    <div className="pc-g2b-suggest">
      <Notice tone="warning" action={<Button size="sm" variant="outline" aria-expanded={isOpen} onClick={() => setIsOpen((before) => !before)}>{t(isOpen ? "facility.g2bIncidents.suggest.hide" : "facility.g2bIncidents.suggest.show")}</Button>}>
        {t("facility.g2bIncidents.suggest.banner", { count: rows.length })}
      </Notice>
      {isOpen ? <IncidentSuggestionList facilityId={facilityId} rows={rows} onDraft={onDraft} /> : null}
    </div>
  );
}
