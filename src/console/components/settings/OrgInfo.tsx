import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useSaveSettings } from "../../hooks/useSettings";
import { checkOrgInfo, orgInfoPatch, toOrgInfo, type OrgInfoDraft, type OrgInfoErrors } from "../../lib/settingsModel";
import type { OrgSettings } from "../../types/org";
import { Button } from "../ui/Button";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";
import { LogoUpload } from "./LogoUpload";
import { SettingsCard } from "./SettingsCard";

export interface SectionProps { settings: OrgSettings; isOwner: boolean; onDirty: (section: string, isDirty: boolean) => void }

const FIELDS = ["name", "legalName", "email"] as const;
const COLUMNS = ["name", "legal_name", "controller_contact_email", "logo_path"] as const;

export function OrgInfo({ settings, isOwner, onDirty }: SectionProps) {
  const { t } = useTranslation("console");
  const [draft, setDraft] = useState<OrgInfoDraft>(() => toOrgInfo(settings));
  const [errors, setErrors] = useState<OrgInfoErrors>({});
  const { formRef, focusFirstError } = useFocusFirstError();
  const { save, isPending, error } = useSaveSettings();
  const patch = orgInfoPatch(settings, draft);
  const isDirty = Object.keys(patch).length > 0;
  useEffect(() => onDirty("org", isDirty), [onDirty, isDirty]);
  if (!isOwner) {
    return (
      <SettingsCard id="settings-org" title={t("settings.org.title")} fields={COLUMNS}>
        <dl className="pc-facts">
          {FIELDS.map((field) => <div key={field}><dt>{t(`settings.org.${field}`)}</dt><dd>{toOrgInfo(settings)[field] || t("common.none")}</dd></div>)}
        </dl>
        <LogoUpload canEdit={false} />
      </SettingsCard>
    );
  }
  const submit = async () => {
    if (isPending || !isDirty) return;
    const found = checkOrgInfo(settings, draft);
    setErrors(found);
    if (Object.keys(found).length > 0) focusFirstError();
    else await save(patch);
  };
  return (
    <SettingsCard id="settings-org" title={t("settings.org.title")} fields={COLUMNS}>
      <form
        className="pc-form pc-measure"
        noValidate
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {FIELDS.map((field) => (
          <TextField
            key={field}
            id={`org-${field}`}
            type={field === "email" ? "email" : "text"}
            label={t(`settings.org.${field}`)}
            hint={field === "email" ? t("settings.org.emailHint") : undefined}
            value={draft[field]}
            autoComplete="off"
            error={errors[field] ? t(`settings.org.error.${errors[field]}`) : null}
            onChange={(event) => {
              setDraft({ ...draft, [field]: event.target.value });
              setErrors({ ...errors, [field]: undefined });
            }}
          />
        ))}
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-actions"><Button type="submit" disabled={!isDirty} isLoading={isPending}>{t("settings.save")}</Button></div>
      </form>
      <LogoUpload canEdit />
    </SettingsCard>
  );
}
