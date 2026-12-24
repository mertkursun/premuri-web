import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useSettingsChanges } from "../../hooks/useSettings";
import { useStaffNames } from "../../hooks/useStaffNames";

interface SettingsCardProps {
  id: string;
  title: string;
  lead?: string;
  /** Columns of `organizations` this section writes, for the "last change" line. */
  fields?: readonly string[];
  children: ReactNode;
}

export function SettingsCard({ id, title, lead, fields, children }: SettingsCardProps) {
  return (
    <section className="pc-card pc-block" id={id} aria-labelledby={`${id}-title`}>
      <h2 className="pc-subtitle" id={`${id}-title`} tabIndex={-1}>{title}</h2>
      {lead ? <p className="pc-caption pc-measure">{lead}</p> : null}
      {children}
      {fields ? <LastChange fields={fields} /> : null}
    </section>
  );
}

function LastChange({ fields }: { fields: readonly string[] }) {
  const { t } = useTranslation("console");
  const { orgId, role, format } = useOrgScope();
  const names = useStaffNames();
  const changes = useSettingsChanges(orgId, role !== "coordinator");
  const last = changes.data?.find((change) => change.fields.some((field) => fields.includes(field)));
  if (!last) return null;
  return <p className="pc-caption pc-num">{t("settings.lastChange", { name: names.byUser(last.actorUserId), date: format.dateTime(last.occurredAt) })}</p>;
}
