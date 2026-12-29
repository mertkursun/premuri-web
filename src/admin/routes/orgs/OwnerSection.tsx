import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { TextField } from "../../../console/components/ui/TextField";
import { Section } from "../../components/Facts";
import type { OrgDetail } from "./model";

export function OwnerSection({ org, onAppoint }: { org: OrgDetail; onAppoint: (email: string) => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) onAppoint(email.trim());
  };
  return (
    <Section title={t("org.owner")}>
      {org.owners.length > 0 ? (
        <ul>{org.owners.map((owner) => <li key={owner.email}>{owner.name ? `${owner.name} · ` : ""}{owner.email}</li>)}</ul>
      ) : (
        <form className="pc-form" onSubmit={submit}>
          <p>{t("org.noOwner")}</p>
          <TextField id="owner-email" type="email" label={t("create.field.ownerEmail")} value={email} disabled={org.isDemo} onChange={(event) => setEmail(event.target.value)} />
          <div className="pc-actions"><Button type="submit" variant="outline" disabled={org.isDemo}>{t("org.appoint")}</Button></div>
        </form>
      )}
    </Section>
  );
}
