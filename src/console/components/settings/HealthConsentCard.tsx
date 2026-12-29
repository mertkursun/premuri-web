import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { fetchHealthConsent, withdrawHealthConsent } from "../../services/healthConsent";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { SettingsCard } from "./SettingsCard";

/** Where a person takes back the permission to send health text. Nothing while none is in force. */
export function HealthConsentCard() {
  const { t } = useTranslation(AI_NS);
  const { userId, format } = useOrgScope();
  const queryClient = useQueryClient();
  const key = ["pc", "aiHealthConsent", userId];
  const consent = useQuery({ queryKey: key, queryFn: fetchHealthConsent, enabled: userId !== null, staleTime: 0 });
  const [isPending, setIsPending] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  if (!consent.data?.isGranted) return null;
  const withdraw = async () => {
    if (isPending) return;
    setIsPending(true);
    setHasFailed(false);
    const isGone = await withdrawHealthConsent();
    setIsPending(false);
    if (!isGone) return setHasFailed(true);
    showFlash(t("settings.withdrawn"));
    await queryClient.invalidateQueries({ queryKey: key });
  };
  const { grantedAt } = consent.data;
  return (
    <SettingsCard id="settings-ai-health-consent" title={t("settings.healthTitle")} lead={t("settings.healthText", { date: grantedAt ? format.date(grantedAt) : "—" })}>
      {hasFailed ? <Notice tone="error">{t("settings.withdrawFailed")}</Notice> : null}
      <div className="pc-actions"><Button variant="outline" isLoading={isPending} onClick={() => void withdraw()}>{t("settings.healthWithdraw")}</Button></div>
    </SettingsCard>
  );
}
