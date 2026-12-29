import { useTranslation } from "react-i18next";
import { TextField } from "../../../console/components/ui/TextField";
import { SelectField } from "../../../console/components/ui/SelectField";
import { CURRENCIES, type CreateForm } from "./createModel";
import { ORG_TYPES } from "./model";

export interface FieldsProps {
  form: CreateForm;
  errors: readonly (keyof CreateForm)[];
  onChange: (patch: Partial<CreateForm>) => void;
}

const HINTS: Partial<Record<keyof CreateForm, string>> = { patientPrice: "create.priceHint", endsOn: "create.endsHint" };

function useField({ form, errors, onChange }: FieldsProps) {
  const { t } = useTranslation();
  return (name: keyof CreateForm, type = "text") => (
    <TextField
      id={`create-${name}`}
      type={type}
      label={t(`create.field.${name}`)}
      value={form[name]}
      hint={name in HINTS ? t(HINTS[name] ?? "") : undefined}
      error={errors.includes(name) ? t(`create.invalid.${name}`) : undefined}
      onChange={(event) => onChange({ [name]: event.target.value })}
    />
  );
}

export function IdentityFields(props: FieldsProps) {
  const { t } = useTranslation();
  const field = useField(props);
  return (
    <>
      <SelectField id="create-kind" label={t("create.field.kind")} value={props.form.kind} onChange={(kind) => props.onChange({ kind })}
        options={["trial", "paid"].map((value) => ({ value, label: t(`create.kind.${value}`) }))} />
      {field("name")}
      {field("legalName")}
      {field("taxId")}
      <SelectField id="create-type" label={t("create.field.orgType")} value={props.form.orgType} onChange={(orgType) => props.onChange({ orgType })}
        options={ORG_TYPES.map((value) => ({ value, label: t(`orgs.type.${value}`) }))} />
      {field("contactEmail", "email")}
      {field("ownerEmail", "email")}
    </>
  );
}

/** The price of one registered person, typed here, and the terms of a paid organisation. */
export function TermsFields(props: FieldsProps) {
  const { t } = useTranslation();
  const field = useField(props);
  return (
    <>
      {field("patientPrice")}
      <SelectField id="create-currency" label={t("create.field.currency")} value={props.form.currency} onChange={(currency) => props.onChange({ currency })}
        options={CURRENCIES.map((value) => ({ value, label: value }))} />
      {field("startsOn", "date")}
      {field("endsOn", "date")}
      {field("seatLimit")}
      {field("graceDays")}
    </>
  );
}
