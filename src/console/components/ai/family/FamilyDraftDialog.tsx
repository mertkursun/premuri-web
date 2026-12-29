import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAiState } from "../../../hooks/useConsoleAi";
import { useFamilyContacts, useFamilyFacts } from "../../../hooks/useFamilyFacts";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { AI_NS } from "../../../i18n/ns";
import { localDay } from "../../../lib/format";
import type { AiState } from "../../../services/consoleAi";
import type { FamilyKind } from "../../../services/healthAi";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { FamilyDraftBody } from "./FamilyDraftBody";

export interface FamilyDraftProps {
  patientId: string;
  kind: FamilyKind;
  sourceId?: string | null;
  isResident: boolean;
  /** Back to where the window was opened from. */
  onClose: () => void;
  /** Opened from another window: the close control reads "Back". */
  isNested?: boolean;
  /** Where a relative is added, when this screen has such a place. */
  onAddContact?: () => void;
}

/** The family message window: it takes the place of the window it was opened from and sends nothing itself. */
export function FamilyDraftDialog(props: FamilyDraftProps) {
  const state = useAiState().data;
  return state ? <Loaded {...props} state={state} /> : null;
}

function Loaded({ state, patientId, kind, sourceId = null, isResident, onClose, isNested = false, onAddContact }: FamilyDraftProps & { state: AiState }) {
  const { t } = useTranslation(AI_NS);
  const { timeZone, role } = useOrgScope();
  const today = localDay(useNow(), timeZone);
  const [includeDescription, setIncludeDescription] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const ask = { patientId, kind, sourceId, includeDescription };
  const facts = useFamilyFacts(ask);
  const contacts = useFamilyContacts(patientId, isResident);
  const close = () => {
    if (isDirty) setIsAsking(true);
    else onClose();
  };
  /* A coordinator may not read the relatives of a resident (CONSOLE-AI-CONTRACT §15). */
  const isHidden = isResident && role === "coordinator";
  const closeLabel = t(isNested ? "family.back" : "draft.close");
  const data = facts.data?.ok ? facts.data.data : null;
  const refusal = facts.data && !facts.data.ok ? facts.data : null;
  const refusalText = !refusal ? null
    : refusal.code !== "FAMILY_NOT_ALLOWED" ? t("family.failed")
    : t(refusal.detail === "family_summary_off" ? "family.summaryOff" : refusal.detail === "incident_family_off" ? "family.incidentOff" : refusal.detail === "own_consent" ? "family.ownConsent" : "family.notAllowed");

  return (
    <Dialog title={t("family.title")} onClose={close} isWide>
      <div className="pc-family">
        {refusalText || contacts.error ? (
          <p role="alert">{refusalText ?? t("family.failed")}</p>
        ) : !data || !contacts.data ? (
          <p role="status">{t("family.loading")}</p>
        ) : contacts.data.length === 0 ? (
          <>
            <p role="status">{t(isHidden ? "family.contactHidden" : "family.noContact")}</p>
            {onAddContact && !isHidden ? <div className="pc-actions"><Button variant="outline" onClick={onAddContact}>{t("family.addContact")}</Button></div> : null}
          </>
        ) : data.facts.length === 0 ? (
          <p role="status">{t("family.noFacts")}</p>
        ) : (
          <FamilyDraftBody state={state} ask={ask} facts={data} contacts={contacts.data} day={today} isOutdated={facts.isPlaceholderData} onIncludeDescription={setIncludeDescription} onDirty={setIsDirty} />
        )}
        {isAsking ? (
          <div className="pc-family__discard" role="alertdialog" aria-label={t("family.discard")}>
            <p>{t("family.discard")}</p>
            <div className="pc-actions">
              <Button variant="outline" autoFocus onClick={() => setIsAsking(false)}>{t("family.keep")}</Button>
              <Button variant="danger-outline" onClick={onClose}>{t("family.drop")}</Button>
            </div>
          </div>
        ) : (
          <div className="pc-dialog__actions">
            <Button variant="ghost" onClick={close}>{closeLabel}</Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
