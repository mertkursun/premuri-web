import { useState } from "react";
import { FacilityCreateDialog } from "../../components/facility/FacilityCreateDialog";
import { ImportWizard } from "../../components/import/ImportWizard";
import { LoadError, LoadingState } from "../../components/ui/states";
import { useImportFacilities } from "../../hooks/import/useImportFacts";
import { useOrgMix } from "../../hooks/facility/useOrgMix";
import { useOrgScope } from "../../hooks/useOrgScope";
import { registerImportNs } from "../../i18n/importNs";
import { INITIAL, type Audience, type WizardState } from "../../lib/import/wizard";
import { audienceOf, facilityFor, kindsFor } from "../../lib/import/wizardSelectors";
import { IMPORT_KINDS, type ImportState } from "../../services/importContract";
import type { Facility } from "../../types/facility";
import { useConsoleLocation } from "../location";
import "../../styles/import.css";

registerImportNs();

const AUDIENCE_OF = { structure: "facility", residents: "facility", patients: "home" } as const;

/** Where the wizard opens: `?kind=` from a list's own page counts as the first step done, when everything it needs is known. */
function openingState(query: URLSearchParams, server: ImportState, own: Audience | null, facilities: readonly Facility[]): WizardState {
  const kind = IMPORT_KINDS.find((item) => item === query.get("kind")) ?? null;
  const named = query.get("for");
  const audience = own ?? (kind && kind in AUDIENCE_OF ? AUDIENCE_OF[kind as keyof typeof AUDIENCE_OF] : named === "home" || named === "facility" ? named : null);
  const base: WizardState = { ...INITIAL, audience, facilityId: query.get("facility") };
  const isBlocked = server.blockedBy !== null && server.blockedBy !== "ORG_DEMO_READ_ONLY";
  if (!kind || !audience || isBlocked || !kindsFor(audience, server.kinds).includes(kind)) return base;
  const facility = facilityFor(kind, audience, facilities, query.get("facility"));
  return facility.isMissing ? base : { ...base, step: "file", kind, facilityId: facility.id };
}

/** `/console/import`: a list becomes records. What the organisation is decides which lists it can bring. */
export function ImportPage({ server }: { server: ImportState }) {
  const { orgId } = useOrgScope();
  const { query } = useConsoleLocation();
  const { mix, isModePending, isMixPending } = useOrgMix();
  const { query: list, open, isReady } = useImportFacilities(orgId, mix);
  const [isCreating, setIsCreating] = useState(false);
  if (list.error && !list.data) return <LoadError error={list.error} onRetry={() => void list.refetch()} />;
  if (isModePending || isMixPending || !isReady) return <LoadingState />;
  return (
    <>
      <ImportWizard mix={mix} server={server} facilities={open} initial={openingState(query, server, audienceOf(mix, null), open)} onAddFacility={() => setIsCreating(true)} />
      {isCreating ? <FacilityCreateDialog onClose={() => setIsCreating(false)} onCreated={() => setIsCreating(false)} /> : null}
    </>
  );
}
