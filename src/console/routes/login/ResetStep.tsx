import { Check, Circle } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { noticeForStop } from "../../components/auth/notices";
import { PasswordField } from "../../components/auth/PasswordField";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { signOut, updatePassword } from "../../services/auth";
import type { AuthFailure } from "../../services/authErrors";
import { goTo } from "../location";
import { PATHS, withQuery } from "../paths";
import { ConsoleLink } from "../Redirect";
import { ResetMfaGate } from "./ResetMfaGate";
import { checkNewPassword, MIN_PASSWORD_LENGTH } from "./passwordRules";

const FAILURE_KEYS: Partial<Record<AuthFailure, string>> = { weak_password: "reset.weak", same_password: "reset.same" };

/**
 * F3 · new password (DESIGN-CONSOLE §8.1). The recovery link signs the tab in at aal1; an account with MFA must give its
 * code first (Supabase refuses a password change below aal2). Afterwards every other session ends and MFA is asked again.
 */
export function ResetStep() {
  const { t } = useTranslation("console");
  const { status, currentAal, nextAal } = useAuth();
  const headingRef = usePageMeta(t("meta.reset"));
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);

  if (status === "loading") return <p className="pc-caption" role="status">{t("common.loading")}</p>;
  if (status !== "signedIn" || failure === "link_expired") {
    return (
      <div className="pc-step">
        <StepHeader title={t("reset.title")} headingRef={headingRef} back={{ to: PATHS.login, label: t("common.backToLogin") }} />
        <Notice tone="lock" action={<ConsoleLink className="pc-btn pc-btn--soft pc-btn--sm" to={PATHS.forgot}>{t("reset.newLink")}</ConsoleLink>}>
          {t("reset.expired")}
        </Notice>
      </div>
    );
  }
  const needsCode = currentAal !== "aal2" && nextAal === "aal2";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = checkNewPassword(password, repeat);
    setErrorKey(problem ? `reset.${problem}` : null);
    if (problem === "tooShort") return passwordRef.current?.focus();
    if (problem === "mismatch") return repeatRef.current?.focus();
    setIsBusy(true);
    setFailure(null);
    const result = await updatePassword(password);
    if (!result.ok) {
      setIsBusy(false);
      const key = FAILURE_KEYS[result.failure];
      if (!key) return setFailure(result.failure);
      setErrorKey(key);
      return passwordRef.current?.focus();
    }
    await signOut("others");
    await signOut("local");
    goTo(withQuery(PATHS.login, { reason: "password" }), { replace: true });
  };

  const isShort = password.length < MIN_PASSWORD_LENGTH;
  return (
    <div className="pc-step">
      <StepHeader title={t("reset.title")} headingRef={headingRef} />
      {failure ? <SpecNotice spec={noticeForStop(failure)} /> : null}
      {needsCode ? (
        <ResetMfaGate />
      ) : (
        <form className="pc-form" noValidate onSubmit={(event) => void submit(event)}>
          <p className="pc-rule" id="reset-rule">
            {isShort ? <Circle size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
            <span>{t("reset.rule")}</span>
          </p>
          <PasswordField
            id="new-password"
            name="new-password"
            label={t("reset.newPassword")}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errorKey && errorKey !== "reset.mismatch" ? t(errorKey) : null}
            inputRef={passwordRef}
            aria-describedby="reset-rule"
            autoFocus
          />
          <PasswordField
            id="repeat-password"
            name="repeat-password"
            label={t("reset.repeat")}
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
            error={errorKey === "reset.mismatch" ? t(errorKey) : null}
            inputRef={repeatRef}
          />
          <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("reset.submitting")}>
            {t("reset.submit")}
          </Button>
        </form>
      )}
    </div>
  );
}
