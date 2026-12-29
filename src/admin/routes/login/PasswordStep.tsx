import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { signInWithPassword } from "../../services/auth";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** First step: e-mail and password. No account creation; the authenticator code follows. */
export function PasswordStep({ notice, onVerified }: { notice: string | null; onVerified: () => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) return setErrors({ email: t("login.emailInvalid") });
    if (!password) return setErrors({ password: t("login.passwordRequired") });
    setIsBusy(true);
    setErrors({});
    const result = await signInWithPassword(address, password);
    setIsBusy(false);
    if (!result.ok) return setErrors({ password: t(`error.${result.error}`) });
    setPassword("");
    onVerified();
  };

  return (
    <form className="pc-step" onSubmit={(event) => void submit(event)} noValidate>
      <div className="pc-step__head">
        <h1 className="pc-step__title">{t("login.title")}</h1>
        <p className="pc-step__lead">{t("login.lead")}</p>
      </div>
      {notice ? <Notice tone="info">{notice}</Notice> : null}
      <TextField id="email" label={t("login.email")} type="email" value={email} error={errors.email ?? null} autoComplete="username" autoFocus onChange={(event) => setEmail(event.target.value)} />
      <TextField id="password" label={t("login.password")} type="password" value={password} error={errors.password ?? null} autoComplete="current-password" onChange={(event) => setPassword(event.target.value)} />
      <Button type="submit" size="lg" isBlock isLoading={isBusy}>{t("login.submit")}</Button>
    </form>
  );
}
