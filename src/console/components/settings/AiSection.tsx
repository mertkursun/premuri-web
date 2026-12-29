import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useAiState } from "../../hooks/useConsoleAi";
import { useOrg } from "../../auth/orgContext";
import { showFlash } from "../../hooks/flash";
import { useSaveSettings } from "../../hooks/useSettings";
import { AI_NS } from "../../i18n/ns";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";
import { AiAllowance, AiPlaces } from "./AiAllowance";
import { AiConsentCard } from "./AiConsentCard";
import { HealthConsentCard } from "./HealthConsentCard";
import type { SectionProps } from "./OrgInfo";
import { SettingsCard } from "./SettingsCard";

/**
 * Switching on names the sub-processor and asks first; switching off works at once. Only while the server publishes a
 * console feature does the card speak of the console (DESIGN-CONSOLE-AI §2.1); otherwise it is the card it always was.
 */
export function AiSection({ settings, isOwner }: SectionProps) {
  const { t } = useTranslation("console");
  const { t: ai } = useTranslation(AI_NS);
  const { selected } = useOrg();
  const state = useAiState().data;
  const hasConsole = (state?.features.length ?? 0) > 0;
  /* The briefing is the console's only use of a model: without it the card speaks of the mobile app alone. */
  const hasBriefing = state?.features.includes("briefing") === true;
  const isDemo = hasConsole && (state?.isDemo === true || selected?.isDemo === true);
  const [isAsking, setIsAsking] = useState(false);
  const { save, isPending, error, reset } = useSaveSettings();
  const turnOn = async () => {
    if (await save({ ai_enabled: true })) setIsAsking(false);
  };
  const turnOff = async () => {
    if ((await save({ ai_enabled: false })) && hasBriefing) showFlash(ai("settings.turnedOff"));
  };
  return (
    <>
      <SettingsCard id="settings-ai" title={t("settings.ai.title")} lead={hasBriefing ? ai("settings.lead") : t("settings.ai.lead")} fields={["ai_enabled"]}>
        <Switch
          label={t("settings.ai.switch")}
          isOn={settings.isAiEnabled && !isDemo}
          isDisabled={!isOwner || isPending || isDemo}
          onChange={(isOn) => {
            reset();
            if (isOn) setIsAsking(true);
            else void turnOff();
          }}
        />
        {error && !isAsking ? <OrgErrorNotice error={error} /> : null}
        {state && hasBriefing ? (
          <>
            <AiPlaces />
            {isDemo ? <p className="pc-caption">{ai("settings.demo")}</p> : null}
            {settings.isAiEnabled && !isDemo ? <AiAllowance state={state} /> : null}
            {!isOwner ? <p className="pc-caption">{ai("settings.ownerOnly")}</p> : null}
          </>
        ) : null}
        {isAsking ? (
          <Dialog title={t("settings.ai.confirmTitle")} onClose={() => setIsAsking(false)} isLocked={isPending}>
            {hasBriefing ? (
              <>
                <p><Trans t={ai} i18nKey="settings.confirmBody" components={{ b: <strong /> }} /></p>
                <p>{ai("settings.confirmProcessor")}</p>
              </>
            ) : (
              <p>{t("settings.ai.confirmBody")}</p>
            )}
            {error ? <OrgErrorNotice error={error} /> : null}
            <div className="pc-dialog__actions">
              <Button variant="ghost" disabled={isPending} onClick={() => setIsAsking(false)}>{t("common.cancel")}</Button>
              <Button isLoading={isPending} onClick={() => void turnOn()}>{hasBriefing ? ai("settings.confirm") : t("settings.ai.confirm")}</Button>
            </div>
          </Dialog>
        ) : null}
      </SettingsCard>
      {hasConsole && settings.isAiEnabled && !isDemo ? <AiConsentCard /> : null}
      {/* Taking a permission back never depends on the switch being on. */}
      {hasConsole ? <HealthConsentCard /> : null}
    </>
  );
}
