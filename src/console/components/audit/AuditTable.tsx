import { Bell, ChevronDown, ChevronRight, Download, Eye, Pencil, Shield, UserRound, type LucideIcon } from "lucide-react";
import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";
import { auditKind, type AuditKind } from "../../lib/auditModel";
import type { AuditText } from "../../hooks/useAuditText";
import type { AuditEntry } from "../../types/org";
import { Tag } from "../ui/Tag";

const ICONS: Record<AuditKind, LucideIcon> = { view: Eye, export: Download, alert: Bell, consent: Shield, people: UserRound, change: Pencil };
const COLUMNS = 6;

interface AuditTableProps {
  entries: readonly AuditEntry[];
  brokenId: number | null;
  stampOf: (iso: string) => string;
  number: (value: number) => string;
  actorOf: (entry: AuditEntry) => string;
  actionOf: (entry: AuditEntry) => string;
  patientOf: (entry: AuditEntry) => string | null;
  text: AuditText;
}

/** Read-only rows; a row opens to its details. There is no edit or delete anywhere (DESIGN-CONSOLE §8.15). */
export function AuditTable({ entries, brokenId, stampOf, number, actorOf, actionOf, patientOf, text }: AuditTableProps) {
  const { t } = useTranslation("console");
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const toggle = (id: number) => setOpened((current) => new Set(current.has(id) ? [...current].filter((item) => item !== id) : [...current, id]));
  return (
    <div className="pc-table-scroll">
      <table className="pc-table">
        <caption className="pc-sr">{t("menu.items.audit")}</caption>
        <thead>
          <tr>
            {["time", "actor", "action", "patient", "record"].map((id) => <th key={id} scope="col">{t(`audit.col.${id}`)}</th>)}
            <th scope="col"><span className="pc-sr">{t("audit.col.detail")}</span></th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const Icon = ICONS[auditKind(entry.action)];
            const isOpen = opened.has(entry.id);
            const Chevron = isOpen ? ChevronDown : ChevronRight;
            const details = text.details(entry);
            const evidence = text.evidence(entry);
            const viewed = text.viewed(entry);
            return (
              <Fragment key={entry.id}>
                <tr data-broken={entry.id === brokenId || undefined}>
                  <td className="pc-num">{stampOf(entry.occurredAt)}</td>
                  <td>{actorOf(entry)}</td>
                  <th scope="row"><span className="pc-audit-action"><Icon size={16} aria-hidden="true" />{actionOf(entry)}</span>{evidence ? <span className="pc-cell-sub pc-cell-wrap pc-audit-evidence">{viewed}<Tag tone={evidence === "server" ? "success" : "neutral"}>{t(`audit.evidence.${evidence}`)}</Tag></span> : null}</th>
                  <td>{patientOf(entry) ?? <span className="pc-cell-muted">{t("common.none")}</span>}</td>
                  <td className="pc-num">{t("audit.record", { id: number(entry.id) })}</td>
                  <td>
                    {details.length > 0 ? (
                      <button type="button" className="pc-icon-btn pc-icon-btn--sm" aria-expanded={isOpen} aria-label={t("audit.openDetail", { id: number(entry.id) })} onClick={() => toggle(entry.id)}>
                        <Chevron size={16} aria-hidden="true" />
                      </button>
                    ) : null}
                  </td>
                </tr>
                {isOpen ? (
                  <tr className="pc-audit-detail">
                    <td colSpan={COLUMNS}>
                      <dl className="pc-facts">
                        {details.map(([key, value]) => (
                          <div key={key}>
                            <dt>{key}</dt>
                            <dd className="pc-num">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
