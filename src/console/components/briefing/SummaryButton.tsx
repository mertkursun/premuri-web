import { Sparkles } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import type { AiState } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { useAiMessage } from "./useAiMessage";

interface SummaryButtonProps {
  state: AiState;
  hasDraft: boolean;
  isWorking: boolean;
  onPress: () => void;
}

/**
 * Off or demo: nothing at all. No contract: the sentence only. Allowance or daily limit used up: the button stays,
 * `aria-disabled`, with the reason read with it (DESIGN-CONSOLE-AI §1.3, §2.4).
 */
export function SummaryButton({ state, hasDraft, isWorking, onPress }: SummaryButtonProps) {
  const { t } = useTranslation(AI_NS);
  const message = useAiMessage(state);
  const reasonId = useId();
  const isBlocked = state.ai === "CONSOLE_AI_QUOTA" || state.ai === "CONSOLE_AI_RATE";
  if (state.ai === "ORG_CONTRACT_INACTIVE") return <p className="pc-caption">{message(state.ai)}</p>;
  if (state.ai !== "ok" && !isBlocked) return null;
  return (
    <>
      <Button
        variant="soft"
        className="pc-briefing__ai"
        isLoading={isWorking}
        loadingLabel={t("briefing.working")}
        aria-disabled={isBlocked || isWorking || undefined}
        aria-describedby={isBlocked ? reasonId : undefined}
        onClick={() => {
          if (!isBlocked && !isWorking) onPress();
        }}
      >
        <Sparkles size={16} aria-hidden="true" />
        {t(hasDraft ? "briefing.again" : "briefing.summarize")}
      </Button>
      {isBlocked ? (
        <p id={reasonId} className="pc-caption pc-briefing__reason">{message(state.ai)}</p>
      ) : (
        <p className="pc-caption pc-num">{t("briefing.left", { count: Math.max(0, state.limit - state.used) })}</p>
      )}
    </>
  );
}
