import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { sendEmailCode, verifyEmailCode } from "../../services/auth";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6,10}$/;

/** E-mail, then the code sent to it. No password, no account creation. */
export function EmailSteps({ notice, onVerified }: { notice: string | null; onVerified: () => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [isSent, setIsSent] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) return setError(t("login.emailInvalid"));
    if (isSent && !CODE.test(code.trim())) return setError(t("error.code"));
    setIsBusy(true);
    setError(null);
    const result = isSent ? await verifyEmailCode(address, code.trim()) : await sendEmailCode(address);
    setIsBusy(false);
    if (!result.ok) return setError(t(`error.${result.error}`));
    if (isSent) onVerified();
    else setIsSent(true);
  };

  const restart = () => {
    setIsSent(false);
    setCode("");
    setError(null);
  };

  return (
    <form className="pc-step" onSubmit={(event) => void submit(event)} noValidate>
      <div className="pc-step__head">
        <h1 className="pc-step__title">{t(isSent ? "login.codeTitle" : "login.title")}</h1>
        <p className="pc-step__lead">{isSent ? t("login.codeLead", { email: email.trim() }) : t("login.lead")}</p>
      </div>
      {notice ? <Notice tone="info">{notice}</Notice> : null}
      {isSent ? (
        <TextField key="code" id="email-code" label={t("login.code")} value={code} error={error} inputMode="numeric" autoComplete="one-time-code" autoFocus onChange={(event) => setCode(event.target.value)} />
      ) : (
        <TextField key="email" id="email" label={t("login.email")} type="email" value={email} error={error} autoComplete="username" autoFocus onChange={(event) => setEmail(event.target.value)} />
      )}
      <Button type="submit" size="lg" isBlock isLoading={isBusy}>{t(isSent ? "login.verify" : "login.send")}</Button>
      {isSent ? (
        <button type="button" className="pc-link pc-link--muted" onClick={restart}>{t("login.otherEmail")}</button>
      ) : null}
    </form>
  );
}
