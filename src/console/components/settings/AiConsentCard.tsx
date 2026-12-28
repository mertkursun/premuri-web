import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { fetchAiConsent, withdrawAiConsent } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { SettingsCard } from "./SettingsCard";

/** The only place of the console where a person takes back the account's AI permission. */
export function AiConsentCard() {
  const { t } = useTranslation(AI_NS);
  const { userId, format } = useOrgScope();
  const queryClient = useQueryClient();
  const key = ["pc", "aiConsent", userId];
  const consent = useQuery({ queryKey: key, queryFn: () => fetchAiConsent(userId ?? ""), enabled: userId !== null, staleTime: 0 });
  const [isPending, setIsPending] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  if (!consent.data?.isCurrent) return null;
  const withdraw = async () => {
    if (isPending) return;
    setIsPending(true);
    setHasFailed(false);
    const isGone = await withdrawAiConsent();
    setIsPending(false);
    if (!isGone) return setHasFailed(true);
    showFlash(t("settings.withdrawn"));
    await queryClient.invalidateQueries({ queryKey: key });
  };
  const { grantedAt } = consent.data;
  return (
    <SettingsCard id="settings-ai-consent" title={t("settings.consentTitle")} lead={t("settings.consentText", { date: grantedAt ? format.date(grantedAt) : "—" })}>
      {hasFailed ? <Notice tone="error">{t("settings.withdrawFailed")}</Notice> : null}
      <div className="pc-actions"><Button variant="outline" isLoading={isPending} onClick={() => void withdraw()}>{t("settings.withdraw")}</Button></div>
    </SettingsCard>
  );
}
