import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchAiConsent, requestBriefingSummary, type AiErrorCode, type BriefingSummary } from "../services/consoleAi";
import { aiStateKey } from "./useConsoleAi";
import { useOrgScope } from "./useOrgScope";

export interface SummaryFlow {
  draft: BriefingSummary | null;
  error: AiErrorCode | null;
  isWorking: boolean;
  isAsking: boolean;
  /** The button: asks for the person's permission first where there is none. */
  summarize: () => void;
  allowed: () => void;
  declined: () => void;
  close: () => void;
}

/** The draft lives only here, in the screen's memory; nothing runs until the button is pressed. */
export function useBriefingSummary(facilityId: string | null, onStale: () => void): SummaryFlow {
  const { orgId, userId } = useOrgScope();
  const { i18n } = useTranslation("console");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<BriefingSummary | null>(null);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const isBusy = useRef(false);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const request = async () => {
    setIsWorking(true);
    const result = await requestBriefingSummary({ orgId, facilityId, locale: i18n.language.startsWith("tr") ? "tr" : "en" });
    if (!isMounted.current) return;
    setIsWorking(false);
    /* The allowance, the switch and the contract are the server's to say: read them again after every try. */
    void queryClient.invalidateQueries({ queryKey: aiStateKey(orgId) });
    if (result.ok) {
      setDraft(result.data);
      onStale();
      return;
    }
    if (result.code === "AI_CONSENT_REQUIRED") setIsAsking(true);
    else setError(result.code);
    if (result.code === "CONSOLE_AI_MISMATCH" || result.code === "CONSOLE_AI_EMPTY") onStale();
  };

  const run = async (hasJustAllowed: boolean) => {
    if (isBusy.current) return;
    isBusy.current = true;
    setError(null);
    const consent = hasJustAllowed || !userId ? null : await fetchAiConsent(userId);
    /* An unreadable consent is left to the server, which refuses without one. */
    if (consent && !consent.isCurrent) setIsAsking(true);
    else await request();
    isBusy.current = false;
  };

  return {
    draft, error, isWorking, isAsking,
    summarize: () => void run(false),
    allowed: () => {
      setIsAsking(false);
      void run(true);
    },
    declined: () => setIsAsking(false),
    close: () => {
      setDraft(null);
      setError(null);
    },
  };
}
