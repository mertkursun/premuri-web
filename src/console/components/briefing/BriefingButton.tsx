import { Siren, Sunrise } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBriefing } from "../../hooks/useBriefing";
import { useBriefingSummary } from "../../hooks/useBriefingSummary";
import { useAiState } from "../../hooks/useConsoleAi";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { hasOpenSos } from "../../lib/briefingModel";
import type { AiState } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { BriefingDialog } from "./BriefingDialog";

/**
 * "Sabah brifingi" (DESIGN-CONSOLE-AI §3): one button in the page's toolbar, the briefing in a dialog. Drawn only once
 * the server says the briefing is switched on and has the function. It never opens by itself.
 */
export function BriefingButton({ facilityId = null }: { facilityId?: string | null }) {
  const state = useAiState().data;
  if (!state?.features.includes("briefing")) return null;
  return <Briefed key={facilityId ?? "all"} state={state} facilityId={facilityId} />;
}

/** Holds the draft, so closing the dialog does not spend the allowance a second time. */
function Briefed({ state, facilityId }: { state: AiState; facilityId: string | null }) {
  const { t } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const query = useBriefing(facilityId, true);
  const flow = useBriefingSummary(facilityId, () => void query.refetch());
  const [isOpen, setIsOpen] = useState(false);
  const data = query.data;
  if (data === null) return null;
  const isEnded = query.error?.code === "ORG_CONTRACT_INACTIVE";
  const total = data && !isEnded ? data.total : 0;
  const isUrgent = total > 0 && data !== undefined && hasOpenSos(data);
  const Icon = isUrgent ? Siren : Sunrise;
  return (
    <>
      <Button
        variant="outline"
        className="pc-briefbtn"
        data-urgent={isUrgent || undefined}
        aria-haspopup="dialog"
        aria-label={total > 0 ? t(isUrgent ? "briefing.openSos" : "briefing.open", { count: total }) : undefined}
        onClick={(event) => {
          /* Safari does not focus a clicked button: the dialog returns focus to whatever holds it. */
          event.currentTarget.focus();
          setIsOpen(true);
        }}
      >
        <Icon size={16} aria-hidden="true" />
        <span className="pc-briefbtn__label">{t("briefing.title")}</span>
        {total > 0 ? <span className="pc-briefbtn__count pc-num" aria-hidden="true">{format.number(total)}</span> : null}
      </Button>
      {isOpen ? <BriefingDialog query={query} state={state} flow={flow} onClose={() => setIsOpen(false)} /> : null}
    </>
  );
}
