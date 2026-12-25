import { motion } from "motion/react";
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useLoginSteps, type StepStop } from "../../auth/useLoginSteps";
import { LegalLinks } from "../../components/auth/LegalLinks";
import { noticeForReason, noticeForStop } from "../../components/auth/notices";
import { PasswordField } from "../../components/auth/PasswordField";
import { SpecNotice } from "../../components/auth/SpecNotice";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { usePageMeta } from "../../hooks/usePageMeta";
import { doorForm, doorFormPart } from "../../motion";
import { signInWithPassword } from "../../services/auth";
import { useConsoleLocation } from "../location";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";
import { isEmail, recallEmail, rememberEmail } from "./emailMemory";

/* "Bize ulaşın": the site has no enterprise contact section yet (DESIGN-CONSOLE §12 open point 1); support is the closest. */
const SALES_HREF = "/support";

interface FieldErrors {
  email?: string;
  password?: string;
}

/** G1 · e-mail + password (DESIGN-CONSOLE §8.1). A real form so password managers recognise it; validated on submit. */
export function LoginStep() {
  const { t } = useTranslation("console");
  const { query } = useConsoleLocation();
  const reason = query.get("reason");
  const headingRef = usePageMeta(t("meta.login"), { focus: false });
  const steps = useLoginSteps();
  const [email, setEmail] = useState(() => (reason === "timeout" ? recallEmail() : ""));
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [stop, setStop] = useState<StepStop | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    const next: FieldErrors = {};
    if (!email.trim()) next.email = t("login.emailRequired");
    else if (!isEmail(email)) next.email = t("login.emailFormat");
    if (!password) next.password = t("login.passwordRequired");
    setErrors(next);
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();
    setIsBusy(true);
    setStop(null);
    const result = await signInWithPassword(email.trim(), password);
    if (!result.ok || !result.data) {
      setIsBusy(false);
      setStop(result.ok ? "unknown" : result.failure);
      setPassword("");
      passwordRef.current?.focus();
      return;
    }
    rememberEmail(result.data.user.email ?? email.trim());
    const stopped = await steps.afterPassword(result.data.user.id);
    setIsBusy(false);
    if (stopped) {
      setStop(stopped);
      setPassword("");
    }
  };

  const notice = stop ? noticeForStop(stop) : noticeForReason(reason);
  const isTimeout = reason === "timeout" && !stop;

  return (
    <motion.div className="pc-step" variants={doorForm} initial="hidden" animate="shown">
      <motion.div variants={doorFormPart}>
        <StepHeader title={t("login.title")} lead={t("login.lead")} headingRef={headingRef} />
      </motion.div>
      <motion.div variants={doorFormPart}>{notice ? <SpecNotice spec={notice} /> : null}</motion.div>
      <motion.form variants={doorFormPart} className="pc-form" method="post" action={PATHS.login} noValidate onSubmit={(event) => void submit(event)}>
        <TextField
          id="email"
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
          readOnly={isBusy}
          error={errors.email}
          autoFocus={!isTimeout}
          inputRef={emailRef}
        />
        <PasswordField
          id="password"
          name="password"
          label={t("login.password")}
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          readOnly={isBusy}
          error={errors.password}
          autoFocus={isTimeout}
          inputRef={passwordRef}
        />
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("login.submitting")}>
          {t("login.submit")}
        </Button>
        <ConsoleLink className="pc-link pc-form__forgot" to={PATHS.forgot} onClick={() => isEmail(email) && rememberEmail(email.trim())}>
          {t("login.forgot")}
        </ConsoleLink>
      </motion.form>
      <motion.p variants={doorFormPart} className="pc-caption">{t("login.passwordNote")}</motion.p>
      <motion.div variants={doorFormPart} className="pc-step__sales">
        <p>
          {t("login.salesQuestion")}{" "}
          <a className="pc-link pc-link--strong" href={SALES_HREF}>
            {t("login.salesLink")}
          </a>
        </p>
        <p className="pc-caption">{t("login.caregiverNote")}</p>
      </motion.div>
      <motion.div variants={doorFormPart}>
        <LegalLinks />
      </motion.div>
    </motion.div>
  );
}
