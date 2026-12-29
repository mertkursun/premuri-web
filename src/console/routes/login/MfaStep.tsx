import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { useLoginSteps, type StepStop } from "../../auth/useLoginSteps";
import { noticeForStop } from "../../components/auth/notices";
import { OTP_LENGTH } from "../../components/auth/format";
import { OtpInput } from "../../components/auth/OtpInput";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { TextField } from "../../components/ui/TextField";
import { usePageMeta } from "../../hooks/usePageMeta";
import { fetchFactors, fetchRecoveryRemaining, verifyRecoveryCode, verifyTotp, type FactorSummary } from "../../services/auth";
import { PATHS } from "../paths";
import { rememberRecoveryUse } from "./recoveryNotice";
import { siteHref } from "../host";

const CLOCK_HINT_AFTER = 2;

/** M1 code step and M2 backup code (DESIGN-CONSOLE §8.2). Six digits send themselves; the button stays. */
export function MfaStep() {
  const { t } = useTranslation("console");
  const { email } = useAuth();
  const steps = useLoginSteps();
  /* This step is one field: focus lands in it, not on the heading, so the code can be typed at once. */
  const headingRef = usePageMeta(t("meta.mfa"), { focus: false });
  const [factors, setFactors] = useState<FactorSummary | null>(null);
  const [isBackup, setIsBackup] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [stop, setStop] = useState<StepStop | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void fetchFactors().then((result) => {
      if (result.ok) setFactors(result.data);
      else setStop(result.failure);
    });
  }, []);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const fail = (messageKey: string) => {
    setFailures((n) => n + 1);
    setError(t(messageKey));
    setCode("");
    inputRef.current?.focus();
  };

  const verify = async (value: string) => {
    if (isBusy) return;
    const trimmed = value.trim();
    if (isBackup ? trimmed === "" : trimmed.length !== OTP_LENGTH) return setError(t(isBackup ? "mfa.backupRequired" : "mfa.codeRequired"));
    if (!isBackup && !factors?.totpFactorId) return setStop("unknown");
    setIsBusy(true);
    setError(null);
    setStop(null);
    const result = isBackup ? await verifyRecoveryCode(trimmed) : await verifyTotp(factors?.totpFactorId ?? "", trimmed);
    if (!result.ok) {
      setIsBusy(false);
      if (result.failure === "wrong_code") return fail(isBackup ? "mfa.wrongBackup" : "mfa.wrongCode");
      if (result.failure === "rate_limited") return setError(t("mfa.locked"));
      if (result.failure === "recovery_unavailable") return setError(t("mfa.recoveryUnavailable"));
      return setStop(result.failure);
    }
    if (isBackup) {
      const left = await fetchRecoveryRemaining();
      if (left.ok) rememberRecoveryUse(left.data);
    }
    const stopped = await steps.afterAal2({ fromSetup: false });
    setIsBusy(false);
    if (stopped) setStop(stopped);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void verify(code);
  };

  const switchMode = () => {
    setIsBackup((was) => !was);
    setCode("");
    setError(null);
  };

  return (
    <div className="pc-step">
      <StepHeader
        title={t("mfa.title")}
        lead={isBackup ? t("mfa.backupLead") : t("mfa.lead")}
        eyebrow={email}
        headingRef={headingRef}
        back={{ to: PATHS.login, label: t("common.otherAccount"), onClick: () => void steps.switchAccount() }}
      />
      {stop ? <SpecNotice spec={noticeForStop(stop)} /> : null}
      <form className="pc-form" noValidate onSubmit={submit}>
        {isBackup ? (
          <TextField
            id="backup-code"
            name="code"
            label={t("mfa.backupLabel")}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            className="pc-field--code"
            error={error}
            inputRef={inputRef}
            autoFocus
          />
        ) : (
          <OtpInput
            ref={inputRef}
            id="otp"
            label={t("mfa.codeLabel")}
            value={code}
            onChange={setCode}
            onComplete={(digits) => void verify(digits)}
            error={error}
            hint={failures >= CLOCK_HINT_AFTER ? t("mfa.clockHint") : null}
            isBusy={isBusy}
          />
        )}
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("mfa.submitting")}>
          {t("mfa.submit")}
        </Button>
      </form>
      <div className="pc-step__links">
        {factors?.hasRecoveryCodes || isBackup ? (
          <button type="button" className="pc-link" onClick={switchMode}>
            {isBackup ? t("mfa.useApp") : t("mfa.useBackup")}
          </button>
        ) : null}
        <details className="pc-details">
          <summary className="pc-link">{t("mfa.cantReach")}</summary>
          <Notice tone="info" action={<a className="pc-link" href={siteHref("/support")}>{t("mfa.support")}</a>}>
            {t("mfa.cantReachBody")}
          </Notice>
        </details>
      </div>
    </div>
  );
}
