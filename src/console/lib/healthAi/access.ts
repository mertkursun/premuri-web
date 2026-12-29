import type { AiState } from "../../services/consoleAi";

export type HealthFeature = "handover" | "family" | "translate";
/** `blocked`: drawn, `aria-disabled`, with the reason (allowance, daily limit). */
export type AiAccess = "hidden" | "ready" | "blocked";

/* Without a live contract nothing is read either, so it hides like "off" (CONSOLE-AI-CONTRACT §14). */
const BLOCKING: readonly string[] = ["CONSOLE_AI_QUOTA", "CONSOLE_AI_RATE"];

/** Whether the model can be asked for health text. Off, demo or not released leaves no trace. */
export function healthAccess(state: AiState | null | undefined, feature: HealthFeature): AiAccess {
  if (!state || !state.features.includes(feature) || !state.isHealthOn || state.isDemo) return "hidden";
  if (state.ai === "ok") return "ready";
  return BLOCKING.includes(state.ai) ? "blocked" : "hidden";
}

/** The family window also works without a model (ready-made template): only the feature and the contract hide it. */
export const hasFamilyDraft = (state: AiState | null | undefined): boolean => state?.features.includes("family") === true && state.ai !== "ORG_CONTRACT_INACTIVE";
