import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSaveSettings } from "../../hooks/useSettings";
import { utcLabel } from "../../lib/schedule/zoned";
import { timeZones } from "../../lib/settingsModel";
import { LOCATION_MODES, type LocationMode } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";
import type { SectionProps } from "./OrgInfo";
import { SettingsCard } from "./SettingsCard";

/** The calendar of the whole organization: shifts, days and reports follow it. */
export function TimeZoneSection({ settings, isOwner, onDirty }: SectionProps) {
  const { t } = useTranslation("console");
  const [zone, setZone] = useState(settings.timezone);
  const { save, isPending, error } = useSaveSettings();
  const isDirty = zone !== settings.timezone;
  useEffect(() => onDirty("zone", isDirty), [onDirty, isDirty]);
  const label = (value: string) => t("settings.zone.option", { zone: value.replace(/_/g, " "), offset: utcLabel(new Date(), value) });
  return (
    <SettingsCard id="settings-zone" title={t("settings.zone.title")} lead={t("settings.zone.lead")} fields={["timezone"]}>
      {isOwner ? (
        <form
          className="pc-form pc-measure"
          onSubmit={(event) => {
            event.preventDefault();
            if (isDirty && !isPending) void save({ timezone: zone });
          }}
        >
          <SelectField id="settings-timezone" label={t("settings.zone.title")} value={zone} options={timeZones(settings.timezone).map((value) => ({ value, label: value === zone ? label(value) : value.replace(/_/g, " ") }))} onChange={setZone} />
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-actions"><Button type="submit" disabled={!isDirty} isLoading={isPending}>{t("settings.save")}</Button></div>
        </form>
      ) : (
        <p className="pc-num">{label(settings.timezone)}</p>
      )}
    </SettingsCard>
  );
}

export function LocationSection({ settings, isOwner, onDirty }: SectionProps) {
  const { t } = useTranslation("console");
  const [mode, setMode] = useState<LocationMode>(settings.locationMode);
  const { save, isPending, error } = useSaveSettings();
  const isDirty = mode !== settings.locationMode;
  useEffect(() => onDirty("location", isDirty), [onDirty, isDirty]);
  return (
    <SettingsCard id="settings-location" title={t("settings.location.title")} lead={t("settings.location.lead")} fields={["visit_location_mode"]}>
      <form
        className="pc-form pc-measure"
        onSubmit={(event) => {
          event.preventDefault();
          if (isDirty && !isPending) void save({ visit_location_mode: mode });
        }}
      >
        <fieldset className="pc-fieldset" disabled={!isOwner}>
          <legend className="pc-sr">{t("settings.location.title")}</legend>
          {LOCATION_MODES.map((value) => (
            <label key={value} className="pc-option">
              <input type="radio" name="location-mode" value={value} checked={mode === value} onChange={() => setMode(value)} />
              <span>{t(`settings.location.${value}`)}</span>
            </label>
          ))}
        </fieldset>
        {error ? <OrgErrorNotice error={error} /> : null}
        {isOwner ? <div className="pc-actions"><Button type="submit" disabled={!isDirty} isLoading={isPending}>{t("settings.save")}</Button></div> : null}
      </form>
    </SettingsCard>
  );
}

/** Switching on names the sub-processor and asks first; switching off works at once. */
export function AiSection({ settings, isOwner }: SectionProps) {
  const { t } = useTranslation("console");
  const [isAsking, setIsAsking] = useState(false);
  const { save, isPending, error, reset } = useSaveSettings();
  const turnOn = async () => {
    if (await save({ ai_enabled: true })) setIsAsking(false);
  };
  return (
    <SettingsCard id="settings-ai" title={t("settings.ai.title")} lead={t("settings.ai.lead")} fields={["ai_enabled"]}>
      <Switch
        label={t("settings.ai.switch")}
        isOn={settings.isAiEnabled}
        isDisabled={!isOwner || isPending}
        onChange={(isOn) => {
          reset();
          if (isOn) setIsAsking(true);
          else void save({ ai_enabled: false });
        }}
      />
      {error && !isAsking ? <OrgErrorNotice error={error} /> : null}
      {isAsking ? (
        <Dialog title={t("settings.ai.confirmTitle")} onClose={() => setIsAsking(false)} isLocked={isPending}>
          <p>{t("settings.ai.confirmBody")}</p>
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-dialog__actions">
            <Button variant="ghost" disabled={isPending} onClick={() => setIsAsking(false)}>{t("common.cancel")}</Button>
            <Button isLoading={isPending} onClick={() => void turnOn()}>{t("settings.ai.confirm")}</Button>
          </div>
        </Dialog>
      ) : null}
    </SettingsCard>
  );
}
