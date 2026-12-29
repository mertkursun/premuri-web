import { useState } from "react";
import { AiConsentDialog, type HealthPurpose } from "../components/ai/AiConsentDialog";
import { AiHealthNotice } from "../components/ai/AiHealthNotice";
import { fetchAiConsent } from "../services/consoleAi";
import { fetchHealthConsent } from "../services/healthConsent";
import type { AskConsent } from "./useAiRequest";
import { useOrgScope } from "./useOrgScope";

/**
 * What stands before health text leaves: the account's AI permission, then the recorded health text permission. Both
 * are read from the server each time, so a withdrawal counts at once. An unreadable one is left to the server, which
 * refuses without it.
 */
export function useHealthGate(purpose: HealthPurpose) {
  const { userId } = useOrgScope();
  const [step, setStep] = useState<{ kind: "consent" | "health"; then: () => void } | null>(null);

  const guard = async (then: () => void) => {
    const consent = userId ? await fetchAiConsent(userId) : null;
    if (consent && !consent.isCurrent) return setStep({ kind: "consent", then });
    const health = await fetchHealthConsent();
    if (health && !health.isGranted) setStep({ kind: "health", then });
    else then();
  };
  /** True when nothing would be asked: a draft may then be written as the window opens. */
  const isClear = async (): Promise<boolean> => {
    const consent = userId ? await fetchAiConsent(userId) : null;
    return consent?.isCurrent === true && (await fetchHealthConsent())?.isGranted === true;
  };
  /* The server refused: ask for the permission it named. */
  const askConsent: AskConsent = (then, code) => setStep({ kind: code === "HEALTH_TEXT_CONSENT_REQUIRED" ? "health" : "consent", then });
  const dialog = step === null ? null : step.kind === "consent"
    ? <AiConsentDialog purpose={purpose} onClose={() => setStep(null)} onGranted={() => { setStep(null); void guard(step.then); }} />
    : <AiHealthNotice onClose={() => setStep(null)} onGranted={() => { setStep(null); step.then(); }} />;

  return { guard: (then: () => void) => void guard(then), askConsent, isClear, dialog };
}
