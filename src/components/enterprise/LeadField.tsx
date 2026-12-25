import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { leadFieldId, type LeadField as Field, type LeadFieldError } from "../../lib/orgLead";

const errorId = (name: Field): string => `lead-${name}-error`;

/** What every control of the form takes so that its label, hint and error are tied to it. */
export interface ControlProps {
  id: string;
  name: Field;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
}

interface LeadFieldProps {
  name: Field;
  error: LeadFieldError | undefined;
  isOptional?: boolean;
  /** Id of a hint under the control (the note's counter), read with the error. */
  hintId?: string;
  isWide?: boolean;
  children: (control: ControlProps) => ReactNode;
  hint?: ReactNode;
}

/** One labelled control of the request form with its error underneath, named for assistive technology. */
export default function LeadField({ name, error, isOptional = false, hintId, isWide = false, children, hint }: LeadFieldProps) {
  const { t } = useTranslation("enterprise");
  const described = [error ? errorId(name) : null, hintId ?? null].filter(Boolean).join(" ");
  return (
    <div className={isWide ? "leadform__field leadform__field--wide" : "leadform__field"}>
      <label htmlFor={leadFieldId(name)}>
        {t(`lead.fields.${name}`)}
        {isOptional ? <span className="leadform__optional"> ({t("lead.optional")})</span> : null}
      </label>
      {children({ id: leadFieldId(name), name, "aria-invalid": error ? true : undefined, "aria-describedby": described || undefined })}
      {hint}
      {error ? <p id={errorId(name)} className="leadform__error">{t(`lead.errors.${name}.${error}`)}</p> : null}
    </div>
  );
}
