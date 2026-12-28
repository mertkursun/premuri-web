import { useTranslation } from "react-i18next";
import { AiSection } from "../../components/settings/AiSection";
import { CareNotePhotosSetting } from "../../components/settings/CareNotePhotosSetting";
import { LocationSection, TimeZoneSection } from "../../components/settings/Choices";
import { NotifyPrefsSection } from "../../components/notify/NotifyPrefs";
import { NotifyRulesSection } from "../../components/notify/NotifyRules";
import { EmergencyLineSection } from "../../components/settings/EmergencyLine";
import { OrgInfo } from "../../components/settings/OrgInfo";
import { AppearanceSection, NotificationSection } from "../../components/settings/Personal";
import { DpaSection, RetentionSection } from "../../components/settings/Policy";
import { VisitMapCard } from "../../components/settings/VisitMapCard";
import { SecuritySection } from "../../components/settings/Security";
import { Notice } from "../../components/ui/Notice";
import { LoadError, LoadingState } from "../../components/ui/states";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useOrgSettings } from "../../hooks/useSettings";
import { useUnsavedGuard } from "../../hooks/useUnsavedGuard";

const SECTIONS = ["org", "zone", "location", "ai", "retention", "dpa", "notifyRules", "lines", "security", "look", "notify", "myNotify"] as const;

/** `/console/settings` (E42). Only an owner changes the organization; everyone has their own security and appearance. */
export function SettingsPage() {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const settings = useOrgSettings(orgId);
  const onDirty = useUnsavedGuard();
  const isOwner = role === "owner";
  const shared = settings.data ? { settings: settings.data, isOwner, onDirty } : null;
  return (
    <div className="pc-settings">
      <nav aria-label={t("settings.sections")}>
        <ul>
          {SECTIONS.map((id) => <li key={id}><a href={`#settings-${id}`}>{t(`settings.${id}.title`)}</a></li>)}
        </ul>
      </nav>
      <div className="pc-stack">
        {isOwner ? null : <Notice tone="lock">{t("settings.readOnly")}</Notice>}
        {shared ? (
          <>
            <OrgInfo {...shared} />
            <TimeZoneSection {...shared} />
            <LocationSection {...shared} />
            <VisitMapCard />
            <CareNotePhotosSetting />
            <AiSection {...shared} />
          </>
        ) : settings.error ? (
          <LoadError error={settings.error} onRetry={() => void settings.refetch()} />
        ) : (
          <LoadingState />
        )}
        <RetentionSection />
        {shared ? <DpaSection {...shared} /> : null}
        <NotifyRulesSection onDirty={onDirty} />
        <EmergencyLineSection />
        <SecuritySection />
        <AppearanceSection />
        <NotificationSection />
        <NotifyPrefsSection onDirty={onDirty} />
      </div>
    </div>
  );
}
