import { CircleAlert } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { useLoginSteps, type StepStop } from "../../auth/useLoginSteps";
import { BackupCodeList } from "../../components/auth/BackupCodeList";
import { noticeForStop } from "../../components/auth/notices";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { generateRecoveryCodes } from "../../services/auth";

type CodesState = { kind: "loading" } | { kind: "codes"; codes: string[] } | { kind: "unavailable" } | { kind: "exists" } | { kind: "failed" };

/**
 * K2 · backup codes (DESIGN-CONSOLE §8.2). Supabase recovery codes are an experimental API that projects may not have
 * yet: when the server refuses, the step explains the fallback (owner resets MFA) and lets the user continue.
 */
export function BackupCodesStep() {
  const { t } = useTranslation("console");
  const { email } = useAuth();
  const steps = useLoginSteps();
  const headingRef = usePageMeta(t("meta.backupCodes"));
  const [state, setState] = useState<CodesState>({ kind: "loading" });
  const [isSaved, setIsSaved] = useState(false);
  const [confirmError, setConfirmError] = useState(false);
  const [stop, setStop] = useState<StepStop | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const hasStarted = useRef(false);
  const checkboxRef = useRef<HTMLInputElement>(null);

  const generate = async () => {
    setState({ kind: "loading" });
    const result = await generateRecoveryCodes();
    if (result.ok) return setState({ kind: "codes", codes: result.data });
    if (result.failure === "already_exists") return setState({ kind: "exists" });
    setState(result.failure === "recovery_unavailable" || result.failure === "unknown" ? { kind: "unavailable" } : { kind: "failed" });
  };

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    void generate();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state.kind === "codes" && !isSaved) {
      setConfirmError(true);
      return checkboxRef.current?.focus();
    }
    setIsBusy(true);
    const stopped = await steps.enterOrg();
    setIsBusy(false);
    if (stopped) setStop(stopped);
  };

  return (
    <div className="pc-step">
      <StepHeader
        title={t("backup.title")}
        lead={state.kind === "codes" ? t("backup.lead") : undefined}
        eyebrow={t("setup.step", { current: 2, total: 2, name: t("setup.stepBackup") })}
        headingRef={headingRef}
      />
      {stop ? <SpecNotice spec={noticeForStop(stop)} /> : null}
      {state.kind === "loading" ? (
        <p className="pc-caption" role="status">
          {t("backup.generating")}
        </p>
      ) : null}
      {state.kind === "codes" ? <BackupCodeList codes={state.codes} email={email ?? ""} /> : null}
      {state.kind === "unavailable" ? <Notice tone="info">{t("backup.unavailable")}</Notice> : null}
      {state.kind === "exists" ? <Notice tone="info">{t("backup.exists")}</Notice> : null}
      {state.kind === "failed" ? (
        <Notice tone="error" action={<button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={() => void generate()}>{t("common.retry")}</button>}>
          {t("backup.failed")}
        </Notice>
      ) : null}
      <form className="pc-form" noValidate onSubmit={(event) => void submit(event)}>
        {state.kind === "codes" ? (
          <div className={`pc-check${confirmError ? " pc-check--error" : ""}`}>
            <input
              ref={checkboxRef}
              id="codes-saved"
              type="checkbox"
              checked={isSaved}
              onChange={(event) => {
                setIsSaved(event.target.checked);
                setConfirmError(false);
              }}
              aria-invalid={confirmError || undefined}
              aria-describedby={confirmError ? "codes-saved-error" : undefined}
            />
            <label htmlFor="codes-saved">{t("backup.confirm")}</label>
            {confirmError ? (
              <p className="pc-field__error" id="codes-saved-error">
                <CircleAlert size={16} aria-hidden="true" />
                <span>{t("backup.confirmError")}</span>
              </p>
            ) : null}
          </div>
        ) : null}
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("common.loading")} disabled={state.kind === "loading"}>
          {t("common.continue")}
        </Button>
      </form>
    </div>
  );
}
