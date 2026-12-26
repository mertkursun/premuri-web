import { useState } from "react";
import { AdmitDone } from "../../../components/facility/admit/AdmitDone";
import { AdmitWizard } from "../../../components/facility/admit/AdmitWizard";
import { useAdmitFlow } from "../../../components/facility/admit/useAdmitFlow";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import type { Facility } from "../../../types/facility";
import { useConsoleLocation } from "../../location";

/** `/console/residents/admit` (CH26): identity, legal representative, consent and bed in one flow. Owner and manager. */
export function AdmitPage() {
  return <FacilityFrame>{(facility) => <Admission key={facility.id} facility={facility} />}</FacilityFrame>;
}

function Admission({ facility }: { facility: Facility }) {
  const [round, setRound] = useState(0);
  return <Flow key={round} facility={facility} onAgain={() => setRound((current) => current + 1)} />;
}

function Flow({ facility, onAgain }: { facility: Facility; onAgain: () => void }) {
  const { query } = useConsoleLocation();
  const flow = useAdmitFlow(facility.id, query.get("bed") ?? "");
  return flow.outcome ? <AdmitDone outcome={flow.outcome} facilityId={facility.id} onAgain={onAgain} /> : <AdmitWizard facilityId={facility.id} flow={flow} />;
}
