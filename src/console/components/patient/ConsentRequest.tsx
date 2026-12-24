import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useConsentRequest } from "../../hooks/useConsentRequest";
import type { OrgErrorCode } from "../../services/errors";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { LoadError, OrgErrorNotice, SkeletonRows } from "../ui/states";

/** Answers that a second try cannot change. */
const FINAL: readonly OrgErrorCode[] = ["ORG_CONSENT_EXISTS", "ORG_CONTRACT_INACTIVE", "NOT_ALLOWED"];

interface ConsentRequestProps {
  groupId: string;
  /** Preselected when still in the group: the person asked last time. */
  preferredUserId?: string | null;
  /** Runs only after the server created the request. */
  onSent: () => void;
  /** The way on without sending; `hasPeople` tells whether somebody could have been asked. */
  renderSkip?: (hasPeople: boolean) => ReactNode;
}

/** The first in-app consent request: choose a family member, send. With nobody in the group it says why nothing can be sent. */
export function ConsentRequest({ groupId, preferredUserId = null, onSent, renderSkip }: ConsentRequestProps) {
  const { t } = useTranslation("console");
  const errorId = useId();
  const request = useConsentRequest(groupId, preferredUserId, onSent);
  const { data: people, error, isFetching, refetch } = request.candidates;
  const skip = renderSkip?.(Boolean(people?.length)) ?? null;
  const actions = skip ? <div className="pc-form__actions">{skip}</div> : null;
  if (error) {
    return (
      <div className="pc-form">
        {FINAL.includes(error.code) ? <OrgErrorNotice error={error} /> : <LoadError error={error} onRetry={() => void refetch()} />}
        {actions}
      </div>
    );
  }
  if (!people) return <div className="pc-form"><SkeletonRows rows={2} />{actions}</div>;
  if (people.length === 0) {
    return (
      <div className="pc-form">
        <Notice tone="info" action={<Button variant="outline" size="sm" isLoading={isFetching} onClick={() => void refetch()}>{t("consentRequest.recheck")}</Button>}>{t("consentRequest.empty")}</Notice>
        {actions}
      </div>
    );
  }
  return (
    <form
      className="pc-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void request.send();
      }}
    >
      <fieldset className="pc-fieldset" disabled={request.isPending} aria-describedby={request.isMissing ? errorId : undefined}>
        <legend>{t("consentRequest.legend")}</legend>
        {people.map((person) => (
          <label key={person.userId} className="pc-option">
            <input type="radio" name="consent-subject" value={person.userId} checked={request.selected === person.userId} onChange={() => request.select(person.userId)} />
            <span>
              <strong>{person.name ?? t("consentRequest.unnamed")}</strong>
              <span className="pc-cell-sub">{t(`consentRequest.role.${person.role}`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {request.isMissing ? <p className="pc-field__error" id={errorId} role="alert">{t("consentRequest.missing")}</p> : null}
      <p className="pc-caption">{t("consentRequest.how")}</p>
      {request.error ? <OrgErrorNotice error={request.error} /> : null}
      <div className="pc-form__actions">
        {skip}
        <Button type="submit" isLoading={request.isPending}>{t("consentRequest.send")}</Button>
      </div>
    </form>
  );
}
