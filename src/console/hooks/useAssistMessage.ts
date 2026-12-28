import { useTranslation } from "react-i18next";
import { useAiMessage } from "../components/briefing/useAiMessage";
import { AI_NS } from "../i18n/ns";
import { renewsText } from "../lib/aiModel";
import type { AiErrorCode, AiState } from "../services/consoleAi";

/** The refusals in the panel's own words: the briefing's sentences speak of "the list". */
export function useAssistMessage(state: AiState) {
  const { t } = useTranslation(AI_NS);
  const message = useAiMessage(state);
  return (code: AiErrorCode | "ok"): string =>
    code === "CONSOLE_AI_QUOTA" ? t("assist.quota", { used: state.used, limit: state.limit, renews: renewsText(t, state.resetsOn) }) : message(code);
}
