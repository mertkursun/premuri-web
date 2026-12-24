import { useTranslation } from "react-i18next";
import { setDisplayPreferences, useDisplayPreferences, type Density } from "../../hooks/preferences";
import { useThemeState } from "../../hooks/themeContext";
import type { ThemeChoice } from "../../hooks/useTheme";
import { NotifyButton } from "../alerts/NotifyButton";
import { Segment } from "../ui/Segment";
import { Switch } from "../ui/Switch";
import { SettingsCard } from "./SettingsCard";

const THEMES: readonly ThemeChoice[] = ["system", "light", "dark"];
const DENSITIES: readonly Density[] = ["comfortable", "compact"];

/** Choices of this browser only; saved at once, every role has them. */
export function AppearanceSection() {
  const { t } = useTranslation("console");
  const { choice, choose } = useThemeState();
  const { density, hasShortcuts } = useDisplayPreferences();
  return (
    <SettingsCard id="settings-look" title={t("settings.look.title")} lead={t("settings.look.lead")}>
      <div className="pc-switchrow">
        <span>{t("settings.look.theme")}</span>
        <Segment label={t("settings.look.theme")} value={choice} options={THEMES.map((value) => ({ value, label: t(`settings.look.${value}`) }))} onChange={choose} />
      </div>
      <div className="pc-switchrow">
        <span>{t("settings.look.density")}</span>
        <Segment label={t("settings.look.density")} value={density} options={DENSITIES.map((value) => ({ value, label: t(`settings.look.${value}`) }))} onChange={(value) => setDisplayPreferences({ density: value })} />
      </div>
      <Switch label={t("settings.look.shortcuts")} hint={t("settings.look.shortcutsHint")} isOn={hasShortcuts} onChange={(isOn) => setDisplayPreferences({ hasShortcuts: isOn })} />
    </SettingsCard>
  );
}

export function NotificationSection() {
  const { t } = useTranslation("console");
  return (
    <SettingsCard id="settings-notify" title={t("settings.notify.title")} lead={t("settings.notify.lead")}>
      <div><NotifyButton /></div>
    </SettingsCard>
  );
}
