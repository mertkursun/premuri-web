import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { useOrg } from "../../auth/orgContext";
import { useLoginSteps, type StepStop } from "../../auth/useLoginSteps";
import { noticeForStop } from "../../components/auth/notices";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import type { OrgError } from "../../services/errors";
import { acceptJoin, forgetJoin, lookupJoin, takeJoinToken, type JoinFailure, type JoinLookup } from "../../services/joinInvite";
import { isConsoleMembership } from "../../types/org";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";
import { JoinAccountForm } from "./JoinAccountForm";
import { JoinSignInForm } from "./JoinSignInForm";

/** Refusals that need words of their own here: the shared ones speak of an 8 character code. */
const LINK_ERRORS: Partial<Record<OrgError["code"], string>> = {
  INVALID_CODE: "join.invalid",
  ORG_INVITE_USED: "join.used",
  ORG_INVITE_EXPIRED: "join.expired",
};

/**
 * O3 · the link of an invitation e-mail. A new person chooses a name and a password here; somebody who has an account
 * signs in. Both then set up or pass the second step, come back to this address and join the organization. The mobile app
 * is not part of it.
 */
export function JoinStep() {
  const { t } = useTranslation("console");
  const { status, currentAal } = useAuth();
  const headingRef = usePageMeta(t("meta.join"));
  const [token] = useState(takeJoinToken);

  if (!token) {
    return (
      <div className="pc-step">
        <StepHeader title={t("join.title")} headingRef={headingRef} />
        <LinkClosed messageKey="join.invalid" />
      </div>
    );
  }
  return (
    <div className="pc-step">
      {status === "loading" ? <Waiting /> : status !== "signedIn" ? <Door token={token} /> : currentAal === "aal2" ? <Accept token={token} /> : <SecondStep />}
    </div>
  );
}

function Waiting() {
  const { t } = useTranslation("console");
  return <p className="pc-caption" role="status">{t("common.loading")}</p>;
}

function LinkClosed({ messageKey }: { messageKey: string }) {
  const { t } = useTranslation("console");
  return (
    <Notice tone="lock" action={<ConsoleLink className="pc-btn pc-btn--soft pc-btn--sm" to={PATHS.login} onClick={forgetJoin}>{t("join.toLogin")}</ConsoleLink>}>
      {t(messageKey)}
    </Notice>
  );
}

/** Nobody is signed in: what the link is for, then the right form. */
function Door({ token }: { token: string }) {
  const { t } = useTranslation("console");
  const [answer, setAnswer] = useState<JoinLookup | JoinFailure | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isOpen = true;
    void lookupJoin(token).then((next) => {
      if (isOpen) setAnswer(next);
    });
    return () => {
      isOpen = false;
    };
  }, [token, attempt]);

  if (!answer) return <Waiting />;
  const again = () => {
    setAnswer(null);
    setAttempt((count) => count + 1);
  };
  if (typeof answer === "string") {
    const retry = <Button variant="outline" size="sm" onClick={again}>{t("common.retry")}</Button>;
    return <Notice tone="error" action={retry}>{t(answer === "tooMany" ? "join.tooMany" : "join.unavailable")}</Notice>;
  }
  if (answer.status !== "open") {
    return (
      <>
        <StepHeader title={t("join.title")} headingRef={null} />
        <LinkClosed messageKey={`join.${answer.status}`} />
      </>
    );
  }
  const lead = t("join.lead", { org: answer.orgName, role: t(`roles.${answer.role}`) });
  return (
    <>
      <StepHeader title={t(answer.hasAccount ? "join.signInTitle" : "join.title")} lead={lead} headingRef={null} />
      {answer.hasAccount ? <JoinSignInForm email={answer.email} /> : <JoinAccountForm token={token} email={answer.email} onChanged={again} />}
    </>
  );
}

/** Signed in with the password only: on to the code, or to setting it up. */
function SecondStep() {
  const { userId } = useAuth();
  const steps = useLoginSteps();
  const [stop, setStop] = useState<StepStop | null>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current || !userId) return;
    hasStarted.current = true;
    void steps.afterPassword(userId).then(setStop);
  }, [steps, userId]);

  return stop ? <SpecNotice spec={noticeForStop(stop)} /> : <Waiting />;
}

/** Both steps are done: join, then open the organization. */
function Accept({ token }: { token: string }) {
  const { t } = useTranslation("console");
  const { email } = useAuth();
  const org = useOrg();
  const steps = useLoginSteps();
  const [error, setError] = useState<OrgError | null>(null);
  const hasStarted = useRef(false);

  const leaveLink = async () => {
    forgetJoin();
    await steps.enterOrg();
  };
  const join = async () => {
    setError(null);
    const result = await acceptJoin(token);
    if (!result.ok) return setError(result.error);
    forgetJoin();
    const rows = await org.reload().catch(() => []);
    const membership = rows.find((row) => row.orgId === result.data.orgId && isConsoleMembership(row));
    if (membership) steps.openOrg(membership);
    else await steps.enterOrg();
  };
  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    void join();
    /* Once, when the step opens; a second try is the button. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!error) return <p className="pc-caption" role="status">{t("join.joining")}</p>;
  const action =
    error.code === "ORG_INVITE_EMAIL_MISMATCH" ? (
      <Button variant="outline" size="sm" onClick={() => void steps.switchAccount(PATHS.join)}>{t("common.otherAccount")}</Button>
    ) : error.code === "UNKNOWN" ? (
      <Button variant="outline" size="sm" onClick={() => void join()}>{t("common.retry")}</Button>
    ) : (
      <Button variant="outline" size="sm" onClick={() => void leaveLink()}>{t("join.toConsole")}</Button>
    );
  return (
    <>
      <StepHeader title={t("join.failedTitle")} eyebrow={email} headingRef={null} />
      <Notice tone="error" action={action}>{t(LINK_ERRORS[error.code] ?? error.messageKey)}</Notice>
    </>
  );
}
