import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { OTP_LENGTH } from "../../components/auth/format";
import { OtpInput } from "../../components/auth/OtpInput";
import { Button } from "../../components/ui/Button";
import { fetchFactors, verifyTotp } from "../../services/auth";

/** The code asked before a password change on an MFA account (Supabase requires aal2 for it). */
export function ResetMfaGate() {
  const { t } = useTranslation("console");
  const { refresh } = useAuth();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void fetchFactors().then((result) => setFactorId(result.ok ? result.data.totpFactorId : null));
  }, []);

  const verify = async (value: string) => {
    if (isBusy || !factorId) return;
    if (value.length !== OTP_LENGTH) return setError(t("mfa.codeRequired"));
    setIsBusy(true);
    const result = await verifyTotp(factorId, value);
    setIsBusy(false);
    if (result.ok) return void (await refresh());
    setCode("");
    setError(t(result.failure === "rate_limited" ? "mfa.locked" : "mfa.wrongCode"));
    inputRef.current?.focus();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void verify(code);
  };

  return (
    <form className="pc-form" noValidate onSubmit={submit}>
      <p className="pc-step__lead">{t("mfa.lead")}</p>
      <OtpInput ref={inputRef} id="reset-otp" label={t("mfa.codeLabel")} value={code} onChange={setCode} onComplete={(digits) => void verify(digits)} error={error} isBusy={isBusy} />
      <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("mfa.submitting")}>
        {t("mfa.submit")}
      </Button>
    </form>
  );
}
