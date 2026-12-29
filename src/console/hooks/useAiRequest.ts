import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAiConsent, type AiErrorCode } from "../services/consoleAi";
import type { CallResult } from "../services/consoleAssist";
import { aiStateKey } from "./useConsoleAi";
import { useOrgScope } from "./useOrgScope";

/** Opens the permission dialog; `then` runs once the person has allowed. */
export type AskConsent = (then: () => void, code?: AiErrorCode) => void;

/**
 * One free question: the person's permission first, then one request at a time. The answer lives only in the panel's
 * memory, and leaving the panel drops it.
 */
export function useAiRequest<T>(askConsent: AskConsent) {
  const { orgId, userId } = useOrgScope();
  const queryClient = useQueryClient();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const isBusy = useRef(false);
  /* A reset (another search, another question) makes a late answer stale. */
  const generation = useRef(0);
  useEffect(() => () => void (generation.current += 1), []);

  const run = async (call: () => Promise<CallResult<T>>, hasJustAllowed = false) => {
    if (isBusy.current) return;
    isBusy.current = true;
    const mine = generation.current;
    setError(null);
    setData(null);
    const consent = hasJustAllowed || !userId ? null : await fetchAiConsent(userId);
    /* An unreadable consent is left to the server, which refuses without one. */
    if (consent && !consent.isCurrent) {
      isBusy.current = false;
      askConsent(() => void run(call, true));
      return;
    }
    setIsWorking(true);
    const result = await call();
    isBusy.current = false;
    void queryClient.invalidateQueries({ queryKey: aiStateKey(orgId) });
    setIsWorking(false);
    if (mine !== generation.current) return;
    if (result.ok) setData(result.data);
    else if (result.code === "AI_CONSENT_REQUIRED" || result.code === "HEALTH_TEXT_CONSENT_REQUIRED") askConsent(() => void run(call, true), result.code);
    else setError(result.code);
  };
  const reset = useCallback(() => {
    generation.current += 1;
    setData(null);
    setError(null);
  }, []);
  return { data, error, isWorking, run: (call: () => Promise<CallResult<T>>) => void run(call), reset };
}
