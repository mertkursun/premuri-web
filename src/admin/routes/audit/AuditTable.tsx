import { useTranslation } from "react-i18next";
import { auditNameKey, stamp, type AuditEntry } from "./model";

const COLUMNS = ["time", "admin", "action", "phase", "target", "reason"] as const;

export function AuditTable({ entries }: { entries: readonly AuditEntry[] }) {
  const { t } = useTranslation();
  return (
    <div className="pc-table-scroll">
      <table className="pc-table">
        <caption className="pc-sr">{t("audit.title")}</caption>
        <thead>
          <tr>{COLUMNS.map((id) => <th key={id} scope="col">{t(`audit.col.${id}`)}</th>)}</tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <th scope="row" className="pc-num">{stamp(entry.at)}</th>
              <td>{entry.adminEmail}</td>
              <td>{t(auditNameKey(entry.action), { defaultValue: entry.action })}</td>
              <td><span className={entry.phase === "failed" ? "pc-tag pc-tag--danger" : "pc-tag"}>{t(`audit.phase.${entry.phase}`)}</span></td>
              <td>{entry.targetId ? `${entry.targetType} · ${entry.targetId}` : "—"}</td>
              <td>{entry.reason ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
