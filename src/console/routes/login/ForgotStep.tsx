import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { noticeForStop } from "../../components/auth/notices";
import { ResendTimer } from "../../components/auth/ResendTimer";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { usePageMeta } from "../../hooks/usePageMeta";
import { requestPasswordReset } from "../../services/auth";
import type { AuthFailure } from "../../services/authErrors";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";
import { isEmail, recallEmail, rememberEmail } from "./emailMemory";

const RESEND_WAIT_S = 60;

/** F1 + F2 (DESIGN-CONSOLE §8.1): never says whether the address is registered. */
export function ForgotStep() {
  const { t } = useTranslation("console");
  const [email, setEmail] = useState(recallEmail);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const headingRef = usePageMeta(sentAt ? t("forgot.sentTitle") : t("meta.forgot"));

  const send = async () => {
    setIsBusy(true);
    setFailure(null);
    const result = await requestPasswordReset(email.trim(), `${window.location.origin}${PATHS.reset}`);
    setIsBusy(false);
    /* Rate limits and unknown addresses look the same to the user on purpose; only a dead connection is reported. */
    if (!result.ok && (result.failure === "network" || result.failure === "config")) return setFailure(result.failure);
    rememberEmail(email.trim());
    setSentAt(Date.now());
    headingRef.current?.focus();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = !email.trim() ? t("login.emailRequired") : !isEmail(email) ? t("login.emailFormat") : null;
    setError(problem);
    if (problem) return inputRef.current?.focus();
    void send();
  };

  if (sentAt) {
    return (
      <div className="pc-step">
        <StepHeader title={t("forgot.sentTitle")} lead={t("forgot.sentBody", { email: email.trim() })} headingRef={headingRef} />
        {failure ? <SpecNotice spec={noticeForStop(failure)} /> : null}
        <ResendTimer key={sentAt} startedAt={sentAt} waitSeconds={RESEND_WAIT_S} onResend={() => void send()} />
        <ConsoleLink className="pc-link" to={PATHS.login}>
          {t("common.backToLogin")}
        </ConsoleLink>
      </div>
    );
  }

  return (
    <div className="pc-step">
      <StepHeader title={t("forgot.title")} lead={t("forgot.lead")} headingRef={headingRef} back={{ to: PATHS.login, label: t("common.backToLogin") }} />
      {failure ? <SpecNotice spec={noticeForStop(failure)} /> : null}
      <form className="pc-form" noValidate onSubmit={submit}>
        <TextField
          id="forgot-email"
          name="email"
          type="email"
          label={t("login.email")}
          placeholder={t("login.emailPlaceholder")}
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={error}
          inputRef={inputRef}
        />
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("forgot.submitting")}>
          {t("forgot.submit")}
        </Button>
      </form>
    </div>
  );
}
