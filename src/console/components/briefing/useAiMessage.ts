import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import type { AiErrorCode, AiState } from "../../services/consoleAi";
import { renewsText } from "../../lib/aiModel";

/** The sentence of a refusal, with the numbers it speaks of. */
export function useAiMessage(state: AiState) {
  const { t } = useTranslation(AI_NS);
  return (code: AiErrorCode | "ok"): string =>
    t(`errors.${code}`, { used: state.used, limit: state.limit, daily: state.dailyLimit, renews: renewsText(t, state.resetsOn) });
}
