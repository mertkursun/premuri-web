import { MessageSquareText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAiState } from "../../../hooks/useConsoleAi";
import { AI_NS } from "../../../i18n/ns";
import { hasFamilyDraft } from "../../../lib/healthAi/access";
import { Button } from "../../ui/Button";

/** [Draft family message]. Nothing while the feature is closed. `autoFocus`: the window it opened has just closed. */
export function FamilyDraftButton({ onPress, autoFocus = false }: { onPress: () => void; autoFocus?: boolean }) {
  const { t } = useTranslation(AI_NS);
  const state = useAiState().data;
  if (!hasFamilyDraft(state)) return null;
  return (
    <Button variant="outline" size="sm" className="pc-ai-entry" autoFocus={autoFocus} onClick={onPress}>
      <MessageSquareText size={16} aria-hidden="true" />
      {t("family.open")}
    </Button>
  );
}
