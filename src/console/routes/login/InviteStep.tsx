import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { useOrg } from "../../auth/orgContext";
import { useLoginSteps } from "../../auth/useLoginSteps";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { OrgErrorNotice } from "../../components/ui/states";
import { TextField } from "../../components/ui/TextField";
import { usePageMeta } from "../../hooks/usePageMeta";
import type { OrgError } from "../../services/errors";
import { acceptStaffInvite, cleanInviteCode, STAFF_INVITE_CODE, type JoinedOrg } from "../../services/invites";
import { isConsoleMembership, isConsoleRole } from "../../types/org";
import { goTo } from "../location";
import { PATHS, withQuery } from "../paths";

/**
 * O2 · staff invite code. For an account that is signed in with the second step: a manager or coordinator joins the
 * organization here instead of in the mobile app. No account is created here, and a carer who joins is told that the
 * console stays closed.
 */
export function InviteStep() {
  const { t } = useTranslation("console");
  const { email } = useAuth();
  const org = useOrg();
  const steps = useLoginSteps();
  const headingRef = usePageMeta(t("meta.invite"));
  const [code, setCode] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);
  const [error, setError] = useState<OrgError | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [carerOf, setCarerOf] = useState<JoinedOrg | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const enter = async (joined: JoinedOrg) => {
    const rows = await org.reload().catch(() => []);
    const membership = rows.find((m) => m.orgId === joined.orgId && isConsoleMembership(m));
    if (membership) steps.openOrg(membership);
    else goTo(withQuery(PATHS.org, { next: steps.next }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    const cleaned = cleanInviteCode(code);
    if (!STAFF_INVITE_CODE.test(cleaned)) {
      setIsInvalid(true);
      inputRef.current?.focus();
      return;
    }
    setIsBusy(true);
    setError(null);
    const result = await acceptStaffInvite(cleaned);
    if (!result.ok) {
      setIsBusy(false);
      setError(result.error);
      inputRef.current?.focus();
      return;
    }
    if (!isConsoleRole(result.data.role)) {
      setIsBusy(false);
      setCarerOf(result.data);
      return;
    }
    await enter(result.data);
    setIsBusy(false);
  };

  const back = { to: withQuery(PATHS.org, { next: steps.next }), label: t("joinInvite.back") };
  if (carerOf) {
    return (
      <div className="pc-step">
        <StepHeader title={t("joinInvite.carerTitle")} eyebrow={email} headingRef={headingRef} />
        <Notice tone="success" icon="phone">{carerOf.orgName ? t("joinInvite.carer", { org: carerOf.orgName }) : t("joinInvite.carerNoName")}</Notice>
        <button type="button" className="pc-link" onClick={() => void steps.switchAccount()}>{t("common.otherAccount")}</button>
      </div>
    );
  }
  return (
    <div className="pc-step">
      <StepHeader title={t("joinInvite.title")} lead={t("joinInvite.lead")} eyebrow={email} headingRef={headingRef} back={back} />
      <form className="pc-form" noValidate onSubmit={(event) => void submit(event)}>
        <TextField
          id="invite-code"
          name="code"
          label={t("joinInvite.code")}
          hint={t("joinInvite.codeHint")}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setIsInvalid(false);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="pc-field--code"
          readOnly={isBusy}
          error={isInvalid ? t("joinInvite.codeFormat") : null}
          inputRef={inputRef}
          autoFocus
        />
        {error ? <OrgErrorNotice error={error} /> : null}
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("joinInvite.submitting")}>
          {t("joinInvite.submit")}
        </Button>
      </form>
      <p className="pc-caption">{t("joinInvite.note")}</p>
    </div>
  );
}
