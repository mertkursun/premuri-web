import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { TextField } from "../../../console/components/ui/TextField";
import { Section } from "../../components/Facts";
import { SelectField } from "../../../console/components/ui/SelectField";
import { ORG_TYPES, type OrgDetail } from "./model";

interface TypeSectionProps {
  org: OrgDetail;
  isBusy: boolean;
  onSave: (orgType: string, salesNote: string | null) => void;
}

export function TypeSection({ org, isBusy, onSave }: TypeSectionProps) {
  const { t } = useTranslation();
  const [orgType, setOrgType] = useState<string>(org.orgType ?? "");
  const [note, setNote] = useState(org.salesNote ?? "");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (orgType) onSave(orgType, note.trim() || null);
  };
  return (
    <Section title={t("org.typeTitle")}>
      <form className="pc-form" onSubmit={submit}>
        <SelectField id="org-type-edit" label={t("orgs.col.type")} value={orgType} disabled={org.isDemo} onChange={setOrgType}
          options={[{ value: "", label: t("common.choose") }, ...ORG_TYPES.map((value) => ({ value, label: t(`orgs.type.${value}`) }))]} />
        <TextField id="org-note" label={t("org.salesNote")} hint={t("org.noteHint")} value={note} maxLength={1000} disabled={org.isDemo} onChange={(event) => setNote(event.target.value)} />
        <div className="pc-actions">
          <Button type="submit" variant="outline" disabled={org.isDemo || !orgType} isLoading={isBusy}>{t("common.save")}</Button>
        </div>
      </form>
    </Section>
  );
}
