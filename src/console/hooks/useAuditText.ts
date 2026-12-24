import { useTranslation } from "react-i18next";
import { detailText, isDetailKey, isViewKind } from "../lib/auditModel";
import type { AuditEntry } from "../types/org";

const SHORT_ID = 8;

/** Words for an audit row's details, the same on the screen and in the CSV. */
export function useAuditText(stampOf: (iso: string) => string, memberOf: (memberId: string) => string | null) {
  const { t } = useTranslation("console");
  const kindsOf = (value: string) => value.split(", ").map((kind) => (isViewKind(kind) ? t(`audit.kind.${kind}`) : kind)).join(", ");
  const valueOf = (entry: AuditEntry, key: string, value: string, isFull: boolean): string => {
    /* An account number of somebody who is not staff: no name is looked up. */
    if (key === "person_id") return isFull || value.length <= SHORT_ID ? value : `${value.slice(0, SHORT_ID)}…`;
    if (key === "kinds") return kindsOf(value);
    if (key === "client_at") return Number.isNaN(Date.parse(value)) ? value : stampOf(value);
    if (key === "source" && entry.action === "view_mobile" && (value === "app" || value === "cache")) return t(`audit.viewSource.${value}`);
    const member = key === "member_id" ? memberOf(value) : null;
    return member ? `${member} · ${value}` : value;
  };
  return {
    /** `isFull`: nothing shortened (CSV). */
    details: (entry: AuditEntry, isFull = false): [string, string][] => Object.entries(entry.detail).map(([key, value]) => [isDetailKey(key) ? t(detailText(entry.action, key)) : key, valueOf(entry, key, value, isFull)]),
    /** What the carer's app says was shown; null for every other row. */
    viewed: (entry: AuditEntry): string | null => (entry.action === "view_mobile" && entry.detail.kinds ? kindsOf(entry.detail.kinds) : null),
    /** Who vouches for a mobile row: the server saw the opening, the kind of record is only the app's word. */
    evidence: (entry: AuditEntry): "server" | "app" | "cache" | null => (entry.action === "group_open_mobile" ? "server" : entry.action === "view_mobile" ? (entry.detail.source === "cache" ? "cache" : "app") : null),
  };
}
export type AuditText = ReturnType<typeof useAuditText>;
