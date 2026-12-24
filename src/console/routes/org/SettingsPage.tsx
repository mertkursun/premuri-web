import { useTranslation } from "react-i18next";
import { AiSection, LocationSection, TimeZoneSection } from "../../components/settings/Choices";
import { OrgInfo } from "../../components/settings/OrgInfo";
import { AppearanceSection, NotificationSection } from "../../components/settings/Personal";
import { DpaSection, RetentionSection } from "../../components/settings/Policy";
import { Notice } from "../../components/ui/Notice";
import { LoadError, SkeletonRows } from "../../components/ui/states";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useOrgSettings } from "../../hooks/useSettings";
import { useUnsavedGuard } from "../../hooks/useUnsavedGuard";

const SECTIONS = ["org", "zone", "location", "ai", "retention", "dpa", "look", "notify"] as const;

/** `/console/settings` (E42). Only an owner changes the organization; everyone sets their own appearance. */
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
            <AiSection {...shared} />
          </>
        ) : settings.error ? (
          <LoadError error={settings.error} onRetry={() => void settings.refetch()} />
        ) : (
          <SkeletonRows />
        )}
        <RetentionSection />
        {shared ? <DpaSection {...shared} /> : null}
        <AppearanceSection />
        <NotificationSection />
      </div>
    </div>
  );
}
