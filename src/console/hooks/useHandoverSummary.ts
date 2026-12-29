import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { fetchAiConsent, type AiErrorCode } from "../services/consoleAi";
import { fetchHandoverSources, requestHandover, type HandoverScope, type HandoverSources, type HandoverSummary } from "../services/healthAi";
import { aiStateKey } from "./useConsoleAi";
import type { AskConsent } from "./useAiRequest";
import { useOrgScope } from "./useOrgScope";

export type HandoverState =
  | { step: "working" }
  | { step: "empty" }
  /** The records moved since the summary was written; it is gone. */
  | { step: "changed" }
  | { step: "done"; summary: HandoverSummary; sources: HandoverSources }
  | { step: "failed"; code: AiErrorCode; sources: HandoverSources | null };

/**
 * One summary per unit (or patient) and period, kept while the page is open: opening it again costs nothing, but reads
 * the notes again and drops the summary when they, or the permission to read them, are no longer the same. The notes
 * are read first, so an empty period asks nothing of the model.
 */
export function useHandoverSummary(scope: HandoverScope, locale: "tr" | "en", askConsent: AskConsent) {
  const client = useQueryClient();
  const { userId } = useOrgScope();
  const [cache, setCache] = useState<Record<string, HandoverState>>({});
  const busy = useRef(new Set<string>());
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => void (isMounted.current = false);
  }, []);
  const key = [scope.unitId ?? scope.patientId, scope.hours, locale].join("|");
  const put = (value: HandoverState) => {
    if (isMounted.current) setCache((current) => ({ ...current, [key]: value }));
  };
  const ask = (code: AiErrorCode | undefined) => {
    if (code === "AI_CONSENT_REQUIRED" || code === "HEALTH_TEXT_CONSENT_REQUIRED") askConsent(() => void load(true), code);
  };
  const load = async (force: boolean) => {
    if (busy.current.has(key) || (!force && cache[key]?.step === "done")) return;
    busy.current.add(key);
    put({ step: "working" });
    const read = await fetchHandoverSources(scope);
    if (!read.ok) {
      put({ step: "failed", code: read.code, sources: null });
      ask(read.code);
    }
    else if (read.data.items.length === 0) put({ step: "empty" });
    else {
      const answer = await requestHandover(scope, locale);
      void client.invalidateQueries({ queryKey: aiStateKey(scope.orgId) });
      if (answer.ok) put({ step: "done", summary: answer.data, sources: read.data });
      else if (answer.code === "CONSOLE_AI_EMPTY") put({ step: "empty" });
      else {
        put({ step: "failed", code: answer.code, sources: read.data });
        ask(answer.code);
      }
    }
    busy.current.delete(key);
  };
  const recheck = async () => {
    const kept = cache[key];
    if (kept?.step !== "done" || busy.current.has(key)) return;
    busy.current.add(key);
    put({ step: "working" });
    const [consent, read] = await Promise.all([userId ? fetchAiConsent(userId) : null, fetchHandoverSources(scope)]);
    if (consent && !consent.isCurrent) put({ step: "failed", code: "AI_CONSENT_REQUIRED", sources: null });
    else if (!read.ok) put({ step: "failed", code: read.code, sources: null });
    else put(JSON.stringify(read.data.items) === JSON.stringify(kept.sources.items) ? kept : { step: "changed" });
    busy.current.delete(key);
  };
  return { state: cache[key] ?? null, load: (force = false) => void load(force), recheck: () => void recheck() };
}
