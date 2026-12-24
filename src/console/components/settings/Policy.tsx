import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DPA_DOCUMENTS } from "../../config/dpa";
import { useOrgScope } from "../../hooks/useOrgScope";
import { usePolicy, useSaveSettings } from "../../hooks/useSettings";
import { useStaffNames } from "../../hooks/useStaffNames";
import { RETENTION_KEYS } from "../../types/org";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { LoadError, OrgErrorNotice, SkeletonRows } from "../ui/states";
import type { SectionProps } from "./OrgInfo";
import { SettingsCard } from "./SettingsCard";

const SKELETON = 3;

/** Read-only: the periods are part of the contract and the same for every organization. */
export function RetentionSection() {
  const { t } = useTranslation("console");
  const policy = usePolicy();
  return (
    <SettingsCard id="settings-retention" title={t("settings.retention.title")} lead={t("settings.retention.lead")}>
      {policy.data ? (
        <dl className="pc-facts pc-measure">
          {RETENTION_KEYS.map((key) => {
            const count = policy.data.retention[key];
            return count === undefined ? null : <div key={key}><dt>{t(`settings.retention.${key}`)}</dt><dd className="pc-num">{t(key.endsWith("_days") ? "settings.retention.days" : "settings.retention.months", { count })}</dd></div>;
          })}
        </dl>
      ) : policy.error ? (
        <LoadError error={policy.error} onRetry={() => void policy.refetch()} />
      ) : (
        <SkeletonRows rows={SKELETON} />
      )}
    </SettingsCard>
  );
}

/** The data processing agreement: the text, then the owner's acceptance; server and database stamp who and when. */
export function DpaSection({ settings, isOwner }: SectionProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const names = useStaffNames();
  const policy = usePolicy();
  const { save, isPending, error } = useSaveSettings();
  const [isRead, setIsRead] = useState(false);
  const [hasError, setHasError] = useState(false);
  const version = policy.data?.dpaVersion;
  const isAccepted = settings.dpaAcceptedAt !== null && settings.dpaVersion === version;
  const documentUrl = version ? DPA_DOCUMENTS[version] : undefined;
  const accept = () => {
    if (isPending || !version || !documentUrl) return;
    setHasError(!isRead);
    if (isRead) void save({ dpa_version: version });
  };
  const body = () => {
    if (!version) return policy.error ? <LoadError error={policy.error} onRetry={() => void policy.refetch()} /> : <SkeletonRows rows={1} />;
    return (
      <>
        <p className="pc-num">{t("settings.dpa.version", { version })}</p>
        {documentUrl ? (
          <a className="pc-link" href={documentUrl} target="_blank" rel="noreferrer">
            {t("settings.dpa.open")}
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : isAccepted ? null : (
          <Notice tone="lock" icon="info">{t("settings.dpa.unpublished")}</Notice>
        )}
        {settings.dpaAcceptedAt ? <Notice tone={isAccepted ? "success" : "info"}>{t(isAccepted ? "settings.dpa.accepted" : "settings.dpa.outdated", { version: settings.dpaVersion ?? "", date: format.date(settings.dpaAcceptedAt), name: names.byUser(settings.dpaAcceptedBy) })}</Notice> : null}
        {isAccepted ? null : isOwner && documentUrl ? (
          <form
            className="pc-form"
            onSubmit={(event) => {
              event.preventDefault();
              accept();
            }}
          >
            <div className="pc-check">
              <input id="dpa-read" type="checkbox" checked={isRead} aria-invalid={hasError || undefined} aria-describedby={hasError ? "dpa-error" : undefined} onChange={(event) => { setIsRead(event.target.checked); setHasError(false); }} />
              <label htmlFor="dpa-read">{t("settings.dpa.check")}</label>
              {hasError ? <p className="pc-field__error" id="dpa-error">{t("settings.dpa.checkFirst")}</p> : null}
            </div>
            {error ? <OrgErrorNotice error={error} /> : null}
            <div className="pc-actions"><Button type="submit" isLoading={isPending}>{t("settings.dpa.accept")}</Button></div>
          </form>
        ) : isOwner ? null : (
          <p>{t("settings.dpa.ownerOnly")}</p>
        )}
      </>
    );
  };
  return <SettingsCard id="settings-dpa" title={t("settings.dpa.title")} lead={t("settings.dpa.lead")} fields={["dpa_version"]}>{body()}</SettingsCard>;
}
