import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { errorKey } from "../../errors";
import { today } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminAction, useAdminQuery } from "../../services/useAdmin";
import type { Lead } from "../leads/model";
import { IdentityFields, TermsFields } from "./CreateFields";
import { EMPTY_FORM, invalidFields, toInput, type CreateForm } from "./createModel";

interface Created {
  orgId: string;
  created: boolean;
  duplicate: "lead" | "name" | null;
  owner: "invited" | "invite_failed" | "none";
}

export function OrgCreate({ call, leadId }: { call: AdminCall; leadId: string | null }) {
  if (!leadId) return <CreateFormView call={call} initial={EMPTY_FORM} leadId={null} />;
  return <FromLead call={call} leadId={leadId} />;
}

/** "Open a trial" from a lead: the form arrives filled with what the person sent. */
function FromLead({ call, leadId }: { call: AdminCall; leadId: string }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ leads: Lead[] }>(call, "leads.list");
  // the result screen stays even though the list is read again after the change
  const [initial, setInitial] = useState<CreateForm | null>(null);
  if (initial) return <CreateFormView call={call} initial={initial} leadId={leadId} />;
  return (
    <QueryBody query={query}>
      {({ leads }) => {
        const lead = leads.find((l) => l.id === leadId);
        if (!lead) return <Notice tone="error">{t("error.code.LEAD_NOT_FOUND")}</Notice>;
        setInitial({
          ...EMPTY_FORM, kind: "trial", name: lead.orgName, legalName: lead.orgName, contactEmail: lead.email,
          ownerEmail: lead.email, orgType: lead.orgType,
        });
        return null;
      }}
    </QueryBody>
  );
}

function CreateFormView({ call, initial, leadId }: { call: AdminCall; initial: CreateForm; leadId: string | null }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<CreateForm>({ ...initial, startsOn: today() });
  const [errors, setErrors] = useState<(keyof CreateForm)[]>([]);
  const create = useAdminAction<Created>(call);
  const change = (patch: Partial<CreateForm>) => setForm((current) => ({ ...current, ...patch }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const bad = invalidFields(form);
    setErrors(bad);
    if (bad.length === 0 && !create.isPending) create.mutate({ action: "orgs.create", input: toInput(form, leadId) });
  };

  if (create.data) {
    const { created, duplicate, owner, orgId } = create.data;
    return (
      <div className="pc-stack">
        <Notice tone={created ? "success" : "info"}>{t(created ? "create.done" : `create.duplicate.${duplicate}`)}</Notice>
        {created && owner === "invited" ? <Notice tone="info">{t("create.invited", { email: form.ownerEmail.trim() })}</Notice> : null}
        {created && owner === "invite_failed" ? <Notice tone="error">{t("create.inviteFailed")}</Notice> : null}
        <div className="pc-actions"><Link className="pc-btn pc-btn--primary" href={`/kurumlar/${orgId}`}>{t("create.open")}</Link></div>
      </div>
    );
  }
  return (
    <form className="pc-stack" onSubmit={submit} noValidate>
      <Section title={t("create.identity")}>
        <div className="pc-form"><IdentityFields form={form} errors={errors} onChange={change} /></div>
      </Section>
      <Section title={t("create.terms")}>
        {form.kind === "trial" ? <p>{t("create.trialTerms")}</p> : (
          <div className="pc-form"><TermsFields form={form} errors={errors} onChange={change} /></div>
        )}
      </Section>
      {errors.length > 0 ? <Notice tone="error">{t("create.fix")}</Notice> : null}
      {create.error ? <Notice tone="error">{t(errorKey(create.error))}</Notice> : null}
      <div className="pc-actions">
        <Button type="submit" isLoading={create.isPending}>{t(form.kind === "trial" ? "create.submitTrial" : "create.submit")}</Button>
      </div>
    </form>
  );
}
