import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { OtpInput } from "../../console/components/auth/OtpInput";
import { Button } from "../../console/components/ui/Button";
import { Loading } from "../components/states";
import { startTotp, verifyTotp, type AuthError, type TotpStart } from "../services/auth";

interface TotpFormProps {
  onVerified: () => void;
  /** Rendered next to the confirm button (cancel or sign out). */
  secondary?: ReactNode;
}

/** The second step: sets the factor up the first time, asks for its code afterwards. */
export function TotpForm({ onVerified, secondary }: TotpFormProps) {
  const { t } = useTranslation();
  const [start, setStart] = useState<TotpStart | null>(null);
  const [startError, setStartError] = useState<AuthError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [code, setCode] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  // The code field is the only thing to do here: ready to type when it appears and after a wrong code.
  useEffect(() => {
    if (start) inputRef.current?.focus();
  }, [start, error]);

  useEffect(() => {
    let isCurrent = true;
    void startTotp().then((result) => {
      if (!isCurrent) return;
      if (result.ok) setStart(result.data);
      else setStartError(result.error);
    });
    return () => {
      isCurrent = false;
    };
  }, [attempt]);

  const verify = async (value: string) => {
    if (!start || isBusy || value.length !== 6) return;
    setIsBusy(true);
    setError(null);
    const result = await verifyTotp(start.factorId, value);
    setIsBusy(false);
    if (result.ok) return onVerified();
    setCode("");
    setError(t(`error.${result.error}`));
  };

  const retry = () => {
    setStartError(null);
    setAttempt((current) => current + 1);
  };

  if (!start) {
    return (
      <div className="pc-step">
        {startError ? <p role="alert">{t(`error.${startError}`)}</p> : <Loading />}
        {startError ? <Button variant="outline" onClick={retry}>{t("common.retry")}</Button> : null}
        {secondary}
      </div>
    );
  }
  return (
    <form
      className="pc-step"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void verify(code);
      }}
    >
      {start.setup ? (
        <>
          <p>{t("totp.setupLead")}</p>
          <div className="pc-qr">
            <div className="pc-qr__tile">
              <img src={start.setup.qrCode} width={176} height={176} alt={t("totp.qrAlt")} />
            </div>
            <div className="pc-qr__side">
              <p className="pc-caption">{t("totp.key")}</p>
              <p className="pc-qr__key pc-num">{start.setup.secret.replace(/(.{4})/g, "$1 ").trim()}</p>
            </div>
          </div>
        </>
      ) : (
        <p className="pc-step__lead">{t("totp.lead")}</p>
      )}
      <OtpInput ref={inputRef} id="totp-code" label={t("totp.code")} value={code} onChange={setCode} onComplete={(digits) => void verify(digits)} error={error} isBusy={isBusy} />
      <Button type="submit" size="lg" isBlock isLoading={isBusy}>{t("totp.verify")}</Button>
      {secondary}
    </form>
  );
}
