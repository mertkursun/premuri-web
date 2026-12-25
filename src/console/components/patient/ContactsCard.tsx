import { Eye, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchGroupContacts } from "../../services/contacts";
import type { OrgError } from "../../services/errors";
import type { GroupContacts } from "../../types/org";
import { Button } from "../ui/Button";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";

type State = { step: "closed" } | { step: "loading" } | { step: "open"; data: GroupContacts } | { step: "error"; error: OrgError };

/**
 * The organization's emergency line on the patient page, and the contacts the ORGANIZATION itself added to the group
 * (gap plan G29, G28; design §14.6). The family's own emergency contacts are never shown in the console: the consent
 * text says so and the server does not return them (`20270120000021`). The card comes CLOSED. The server writes an
 * audit row for every read, so the read runs only when the button is pressed: never on mount, never on focus, never
 * again by itself. The answer lives in this card only; a new page starts closed.
 * `isLocked` = no consent: no button, nothing is asked of the server.
 */
export function ContactsCard({ groupId, isLocked = false }: { groupId: string; isLocked?: boolean }) {
  const { t } = useTranslation("console");
  const [state, setState] = useState<State>({ step: "closed" });
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const read = async () => {
    if (state.step === "loading") return;
    setState({ step: "loading" });
    const result = await fetchGroupContacts(groupId);
    if (isMounted.current) setState(result.ok ? { step: "open", data: result.data } : { step: "error", error: result.error });
  };
  const hasNoConsent = isLocked || (state.step === "error" && state.error.code === "ORG_CONSENT_REQUIRED");
  return (
    <section className="pc-card pc-block pc-col-12" aria-labelledby="contacts-title">
      <h2 className="pc-subtitle" id="contacts-title">{t("contacts.title")}</h2>
      <div aria-live="polite" aria-busy={state.step === "loading"}>
        {hasNoConsent ? (
          <EmptyState icon={Lock} title={t("contacts.locked")} body={t("contacts.lockedBody")} />
        ) : state.step === "closed" ? (
          <>
            <p className="pc-measure">{t("contacts.closedBody")}</p>
            <div className="pc-actions">
              <Button variant="outline" onClick={() => void read()}>
                <Eye size={16} aria-hidden="true" />
                {t("contacts.show")}
              </Button>
            </div>
          </>
        ) : state.step === "loading" ? (
          <LoadingState />
        ) : state.step === "error" ? (
          <LoadError error={state.error} onRetry={() => void read()} />
        ) : (
          <ContactList data={state.data} />
        )}
      </div>
    </section>
  );
}

/** The line first; the organization's own contacts only when there are some. Nothing here speaks for the family's list. */
function ContactList({ data }: { data: GroupContacts }) {
  const { t } = useTranslation("console");
  return (
    <>
      {data.line ? (
        <ul className="pc-people pc-contacts">
          <li>
            <span>
              <strong>{data.line.label}</strong>
              <span className="pc-cell-sub pc-num">{data.line.phone}</span>
            </span>
            <Tag tone="primary">{t("contacts.orgLine")}</Tag>
          </li>
        </ul>
      ) : (
        <p className="pc-measure">{t("contacts.noLine")}</p>
      )}
      {data.contacts.length > 0 ? (
        <>
          <h3 className="pc-caption" id="contacts-org-added">{t("contacts.orgAdded")}</h3>
          <ul className="pc-people pc-contacts" aria-labelledby="contacts-org-added">
            {data.contacts.map((contact) => (
              <li key={contact.id}>
                <span>
                  <strong>{contact.name ?? t("detail.unnamed")}</strong>
                  <span className="pc-cell-sub pc-num">{[contact.relationship, contact.phone ?? t("contacts.noPhone")].filter(Boolean).join(" · ")}</span>
                </span>
                <Tag tone={contact.isLinked ? "success" : "neutral"}>{t(contact.isLinked ? "contacts.linked" : "contacts.notLinked")}</Tag>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="pc-caption">{t("contacts.familyHidden")}</p>
      <p className="pc-caption">{t("contacts.audited")}</p>
    </>
  );
}
