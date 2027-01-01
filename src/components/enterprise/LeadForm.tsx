import { trackEvent } from "../../analytics/gtag";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Trans, useTranslation } from "react-i18next";
import { LEGAL } from "../../config/legal";
import { edgeFunctionUrl } from "../../config/publicEnv";
import { ROUTES } from "../../config/site";
import {
  EMPTY_LEAD, LEAD_FIELDS, NOTE_MAX, ORG_LEAD_FUNCTION, ORG_TYPES, PATIENT_BANDS, STAFF_BANDS, TRAP_MAX,
  buildLeadPayload, leadFieldId, submitLead, validateLead, type LeadErrors, type LeadOutcome, type LeadValues, type OrgType,
} from "../../lib/orgLead";
import { Link } from "../../router/Link";
import LeadField, { type ControlProps } from "./LeadField";
import "./LeadForm.css";

type Status = "idle" | "sending" | LeadOutcome;
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const NOTE_COUNT_ID = "lead-note-count";

/**
 * The organisation request form: checks the fields the way the server does, posts them to the `org-lead` Edge Function and
 * says plainly what happened. A page for one kind of organisation passes that kind, chosen beforehand. Without a configured address it shows the contact e-mail instead of a form that cannot send.
 */
export default function LeadForm({ orgType }: { orgType?: OrgType }) {
  const { t, i18n } = useTranslation("enterprise");
  const url = edgeFunctionUrl(ORG_LEAD_FUNCTION);
  const [values, setValues] = useState<LeadValues>(() => (orgType ? { ...EMPTY_LEAD, orgType } : EMPTY_LEAD));
  const [errors, setErrors] = useState<LeadErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const form = useRef<HTMLFormElement>(null);
  const outcome = useRef<HTMLParagraphElement>(null);
  const done = useRef<HTMLDivElement>(null);
  const isSending = status === "sending";
  const failure = status === "invalid" || status === "limited" || status === "unavailable" ? status : null;

  /* The result takes the focus, so a keyboard or screen-reader user lands on what happened. */
  useEffect(() => {
    if (status === "ok") done.current?.focus();
    else if (failure) outcome.current?.focus();
  }, [status, failure]);

  const change = (event: ChangeEvent<Control>) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (name in current ? Object.fromEntries(Object.entries(current).filter(([key]) => key !== name)) : current));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!url || isSending) return;
    const found = validateLead(values);
    setErrors(found);
    const first = LEAD_FIELDS.find((name) => found[name]);
    if (first) {
      setStatus("idle");
      form.current?.querySelector<HTMLElement>(`#${leadFieldId(first)}`)?.focus();
      return;
    }
    setStatus("sending");
    const result = await submitLead(url, buildLeadPayload(values, i18n.language === "en" ? "en" : "tr"));
    /* Only that a request was sent: nothing of what was typed. */
    if (result === "ok") trackEvent("generate_lead");
    setStatus(result);
  };

  if (!url) {
    return (
      <div className="leadform leadform--note">
        <h3>{t("lead.unconfigured.title")}</h3>
        <p><Trans t={t} i18nKey="lead.unconfigured.body" components={{ mail: <a href={`mailto:${LEGAL.email}`} /> }} /></p>
      </div>
    );
  }
  if (status === "ok") {
    return (
      <div className="leadform leadform--note" role="status" tabIndex={-1} ref={done}>
        <h3>{t("lead.success.title")}</h3>
        <p>{t("lead.success.body")}</p>
      </div>
    );
  }
  const text = (control: ControlProps, extra: { type: string; autoComplete: string; maxLength: number; inputMode?: "email" | "tel"; placeholder?: string }, isRequired = false) => (
    <input {...control} {...extra} value={values[control.name]} onChange={change} aria-required={isRequired || undefined} />
  );
  const choice = (control: ControlProps, options: readonly string[], label: (option: string) => string, isRequired = false) => (
    <select {...control} value={values[control.name]} onChange={change} aria-required={isRequired || undefined}>
      <option value="">{t("lead.choose")}</option>
      {options.map((option) => <option key={option} value={option}>{label(option)}</option>)}
    </select>
  );
  return (
    <form ref={form} className="leadform" onSubmit={(event) => void submit(event)} noValidate aria-busy={isSending}>
      <div className="leadform__grid">
        <LeadField name="orgName" error={errors.orgName}>
          {(control) => text(control, { type: "text", autoComplete: "organization", maxLength: 120 }, true)}
        </LeadField>
        <LeadField name="orgType" error={errors.orgType}>
          {(control) => choice(control, ORG_TYPES, (option) => t(`lead.orgTypes.${option}`), true)}
        </LeadField>
        <LeadField name="contactName" error={errors.contactName}>
          {(control) => text(control, { type: "text", autoComplete: "name", maxLength: 80 }, true)}
        </LeadField>
        <LeadField name="email" error={errors.email}>
          {(control) => text(control, { type: "email", autoComplete: "email", inputMode: "email", maxLength: 254, placeholder: t("lead.placeholders.email") }, true)}
        </LeadField>
        <LeadField name="phone" error={errors.phone} isOptional>
          {(control) => text(control, { type: "tel", autoComplete: "tel", inputMode: "tel", maxLength: 20, placeholder: t("lead.placeholders.phone") })}
        </LeadField>
        <LeadField name="patientBand" error={errors.patientBand} isOptional>
          {(control) => choice(control, PATIENT_BANDS, (option) => option)}
        </LeadField>
        <LeadField name="staffBand" error={errors.staffBand} isOptional>
          {(control) => choice(control, STAFF_BANDS, (option) => option)}
        </LeadField>
        <LeadField
          name="note" error={errors.note} isOptional isWide hintId={NOTE_COUNT_ID}
          hint={<p id={NOTE_COUNT_ID} className="leadform__count num">{t("lead.noteCount", { used: values.note.trim().length, max: NOTE_MAX })}</p>}
        >
          {(control) => <textarea {...control} rows={4} value={values.note} onChange={change} />}
        </LeadField>
      </div>
      {/* A field no person fills: hidden from sight, the tab order and assistive technology. */}
      <div className="leadform__trap" aria-hidden="true">
        <label htmlFor="lead-website">{t("lead.fields.website")}</label>
        <input id="lead-website" name="website" type="text" tabIndex={-1} autoComplete="off" maxLength={TRAP_MAX} value={values.website} onChange={change} />
      </div>
      <p ref={outcome} className="leadform__outcome" role="alert" tabIndex={-1} data-shown={failure !== null}>
        {failure ? t(`lead.outcome.${failure}`) : ""}
      </p>
      <div className="leadform__foot">
        <button type="submit" className="leadform__submit" disabled={isSending}>{t(isSending ? "lead.sending" : "lead.submit")}</button>
        <p className="leadform__notice">
          <Trans t={t} i18nKey="lead.notice" components={{ kvkk: <Link to={ROUTES.kvkk} />, privacy: <Link to={ROUTES.privacy} /> }} />
        </p>
      </div>
    </form>
  );
}
