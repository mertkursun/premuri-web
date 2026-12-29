import { useTranslation } from "react-i18next";
import { TextField } from "../../../console/components/ui/TextField";
import { SelectField } from "../../../console/components/ui/SelectField";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import type { CreateForm } from "./createModel";
import { ORG_TYPES, type PricePlan } from "./model";

export interface FieldsProps {
  form: CreateForm;
  errors: readonly (keyof CreateForm)[];
  onChange: (patch: Partial<CreateForm>) => void;
}

function useField({ form, errors, onChange }: FieldsProps) {
  const { t } = useTranslation();
  return (name: keyof CreateForm, type = "text") => (
    <TextField
      id={`create-${name}`}
      type={type}
      label={t(`create.field.${name}`)}
      value={form[name]}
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

/** Price and terms of a paid organisation; an existing price plan can fill the price fields. */
export function TermsFields(props: FieldsProps & { call: AdminCall }) {
  const { t } = useTranslation();
  const field = useField(props);
  const plans = useAdminQuery<{ plans: PricePlan[] }>(props.call, "orgs.plans").data?.plans ?? [];
  const keyOf = (plan: PricePlan) => `${plan.code}|${plan.currency}|${plan.validFrom}`;
  const current = plans.find((p) => keyOf(p) === `${props.form.planCode}|${props.form.currency}|${props.form.validFrom}`);
  const pick = (key: string) => {
    const plan = plans.find((p) => keyOf(p) === key);
    if (!plan) return;
    props.onChange({
      planCode: plan.code, currency: plan.currency, validFrom: plan.validFrom, patientPrice: String(plan.patientPrice),
      seatPrice: String(plan.seatPrice), monthlyMinimum: String(plan.monthlyMinimum),
    });
  };
  return (
    <>
      {plans.length > 0 ? (
        <SelectField id="create-existing" label={t("create.existingPlan")} value={current ? keyOf(current) : ""} onChange={pick}
          options={[{ value: "", label: t("create.newPlan") }, ...plans.map((p) => ({ value: keyOf(p), label: `${p.code} · ${p.currency} · ${p.validFrom}` }))]} />
      ) : null}
      {field("planCode")}
      {field("currency")}
      {field("validFrom", "date")}
      {field("patientPrice")}
      {field("seatPrice")}
      {field("monthlyMinimum")}
      {field("seatLimit")}
      {field("startsOn", "date")}
      {field("endsOn", "date")}
      {field("graceDays")}
    </>
  );
}
