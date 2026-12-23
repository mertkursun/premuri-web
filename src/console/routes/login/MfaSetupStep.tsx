import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useLoginSteps, type StepStop } from "../../auth/useLoginSteps";
import { noticeForStop } from "../../components/auth/notices";
import { OTP_LENGTH } from "../../components/auth/format";
import { OtpInput } from "../../components/auth/OtpInput";
import { QrPanel } from "../../components/auth/QrPanel";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { enrollTotp, verifyTotp, type TotpEnrollment } from "../../services/auth";
import { PATHS } from "../paths";

/** K1 · first enrolment of the authenticator app (DESIGN-CONSOLE §8.2). No way out but "another account": aal2 is required. */
export function MfaSetupStep() {
  const { t } = useTranslation("console");
  const steps = useLoginSteps();
  const headingRef = usePageMeta(t("meta.mfaSetup"));
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [hasEnrollFailed, setHasEnrollFailed] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [stop, setStop] = useState<StepStop | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasStarted = useRef(false);

  const start = async () => {
    setHasEnrollFailed(false);
    const result = await enrollTotp();
    if (result.ok) setEnrollment(result.data);
    else setHasEnrollFailed(true);
  };

  useEffect(() => {
    /* StrictMode mounts twice in development; a second enrolment would replace the QR code the user is scanning. */
    if (hasStarted.current) return;
    hasStarted.current = true;
    void start();
  }, []);

  const verify = async (value: string) => {
    if (isBusy || !enrollment) return;
    if (value.length !== OTP_LENGTH) return setError(t("mfa.codeRequired"));
    setIsBusy(true);
    setError(null);
    const result = await verifyTotp(enrollment.factorId, value);
    if (!result.ok) {
      setIsBusy(false);
      setCode("");
      inputRef.current?.focus();
      if (result.failure === "wrong_code") return setError(t("mfa.wrongCode"));
      if (result.failure === "rate_limited") return setError(t("mfa.locked"));
      return setStop(result.failure);
    }
    const stopped = await steps.afterAal2({ fromSetup: true });
    setIsBusy(false);
    if (stopped) setStop(stopped);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void verify(code);
  };

  return (
    <div className="pc-step">
      <StepHeader
        title={t("setup.title")}
        lead={t("setup.lead")}
        eyebrow={t("setup.step", { current: 1, total: 2, name: t("setup.stepApp") })}
        headingRef={headingRef}
        back={{ to: PATHS.login, label: t("common.otherAccount"), onClick: () => void steps.switchAccount() }}
      />
      {stop ? <SpecNotice spec={noticeForStop(stop)} /> : null}
      <ol className="pc-steps">
        <li>
          <p>{t("setup.step1")}</p>
          <p className="pc-caption">{t("setup.step1Hint")}</p>
        </li>
        <li>
          <p>{t("setup.step2")}</p>
          {enrollment ? (
            <QrPanel enrollment={enrollment} />
          ) : hasEnrollFailed ? (
            <Notice tone="error" action={<button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={() => void start()}>{t("common.retry")}</button>}>
              {t("setup.enrollFailed")}
            </Notice>
          ) : (
            <p className="pc-caption" role="status">
              {t("setup.preparing")}
            </p>
          )}
        </li>
        <li>
          <p>{t("setup.step3")}</p>
          <form className="pc-form" noValidate onSubmit={submit}>
            <OtpInput ref={inputRef} id="otp-setup" label={t("mfa.codeLabel")} value={code} onChange={setCode} onComplete={(digits) => void verify(digits)} error={error} isBusy={isBusy} />
            <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("mfa.submitting")} disabled={!enrollment}>
              {t("setup.submit")}
            </Button>
          </form>
        </li>
      </ol>
    </div>
  );
}
