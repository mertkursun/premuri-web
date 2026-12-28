import type { AiState } from "../../services/consoleAi";

export const isAiBlocked = (state: AiState): boolean => state.ai === "CONSOLE_AI_QUOTA" || state.ai === "CONSOLE_AI_RATE";
/** Off and demo: no free question at all. Allowance used up: it stays, `aria-disabled`, with the reason. */
export const offersAi = (state: AiState): boolean => !state.isDemo && (state.ai === "ok" || isAiBlocked(state));
