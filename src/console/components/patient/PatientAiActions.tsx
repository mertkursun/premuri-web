import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAiState } from "../../hooks/useConsoleAi";
import { useOrgScope } from "../../hooks/useOrgScope";
import { fetchIsHomePatient } from "../../services/patientContacts";
import { FamilyDraftButton } from "../ai/family/FamilyDraftButton";
import { FamilyDraftDialog } from "../ai/family/FamilyDraftDialog";
import { HandoverSummaryButton } from "../ai/handover/HandoverSummaryButton";

interface Props { orgPatientId: string; name: string; canAddContact: boolean }

const goTo = (id: string) => () => window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 0);

/**
 * The home-care patient's two AI entries. A facility resident has them on the handover page and in the resident window,
 * so nothing is drawn (or read) for one, or while neither feature is released.
 */
export function PatientAiActions(props: Props) {
  const features = useAiState().data?.features;
  const isReleased = features?.includes("handover") === true || features?.includes("family") === true;
  return isReleased ? <HomeActions {...props} /> : null;
}

function HomeActions({ orgPatientId, name, canAddContact }: Props) {
  const { orgId } = useOrgScope();
  const isHome = useQuery({
    queryKey: ["pc", orgId, "isHomePatient", orgPatientId],
    queryFn: async () => {
      const result = await fetchIsHomePatient(orgPatientId);
      if (!result.ok) throw result.error;
      return result.data;
    },
    retry: false,
  });
  const [isWriting, setIsWriting] = useState(false);
  const [hasWritten, setHasWritten] = useState(false);
  if (isHome.data !== true) return null;
  const close = () => {
    setIsWriting(false);
    setHasWritten(true);
  };
  return (
    <>
      <HandoverSummaryButton unitId={null} patientId={orgPatientId} hours={12} name={name} onShowVisits={goTo("visits-title")} />
      <FamilyDraftButton
        autoFocus={hasWritten}
        onPress={() => setIsWriting(true)}
      />
      {isWriting ? (
        <FamilyDraftDialog
          patientId={orgPatientId}
          kind="visit"
          isResident={false}
          onClose={close}
          onAddContact={canAddContact ? () => {
            close();
            goTo("org-contacts")();
          } : undefined}
        />
      ) : null}
    </>
  );
}
