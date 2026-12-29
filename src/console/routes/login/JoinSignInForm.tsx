import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { noticeForStop } from "../../components/auth/notices";
import { PasswordField } from "../../components/auth/PasswordField";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { TextField } from "../../components/ui/TextField";
import { signInWithPassword } from "../../services/auth";
import type { AuthFailure } from "../../services/authErrors";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";
import { rememberEmail } from "./emailMemory";

/** The invited address has an account: its own password. The session itself moves JoinStep on. */
export function JoinSignInForm({ email }: { email: string }) {
  const { t } = useTranslation("console");
  const [password, setPassword] = useState("");
  const [isMissing, setIsMissing] = useState(false);
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    setIsMissing(!password);
    if (!password) return passwordRef.current?.focus();
    setIsBusy(true);
    setFailure(null);
    const result = await signInWithPassword(email, password);
    if (result.ok) return rememberEmail(email);
    setIsBusy(false);
    setFailure(result.failure);
    setPassword("");
    passwordRef.current?.focus();
  };

  return (
    <>
      <Notice tone="info">{t("join.hasAccount")}</Notice>
      {failure ? <SpecNotice spec={noticeForStop(failure)} /> : null}
      <form className="pc-form" method="post" noValidate onSubmit={(event) => void submit(event)}>
        <TextField id="email" name="email" type="email" label={t("login.email")} autoComplete="username" value={email} readOnly />
        <PasswordField
          id="password"
          name="password"
          label={t("login.password")}
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          readOnly={isBusy}
          error={isMissing ? t("login.passwordRequired") : undefined}
          inputRef={passwordRef}
          autoFocus
        />
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("login.submitting")}>
          {t("login.submit")}
        </Button>
        <ConsoleLink className="pc-link pc-form__forgot" to={PATHS.forgot} onClick={() => rememberEmail(email)}>
          {t("login.forgot")}
        </ConsoleLink>
      </form>
      <p className="pc-caption">{t("join.forgotNote")}</p>
    </>
  );
}
