import { CircleAlert } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { LegalLinks } from "../../components/auth/LegalLinks";
import { PasswordField } from "../../components/auth/PasswordField";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { TextField } from "../../components/ui/TextField";
import { signInWithPassword } from "../../services/auth";
import { registerJoin } from "../../services/joinInvite";
import { rememberEmail } from "./emailMemory";
import { checkNewPassword } from "./passwordRules";

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 80;

interface JoinAccountFormProps {
  token: string;
  email: string;
  /** The invitation or the account changed meanwhile: ask the server again. */
  onChanged: () => void;
}
interface FieldErrors { name?: string; password?: string; repeat?: string; terms?: string }

/** Name + password for the invited address. The link proves the mailbox, so no confirmation e-mail follows. */
export function JoinAccountForm({ token, email, onChanged }: JoinAccountFormProps) {
  const { t } = useTranslation("console");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [isAccepted, setIsAccepted] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failureKey, setFailureKey] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);
  const termsRef = useRef<HTMLInputElement>(null);

  const show = (next: FieldErrors): boolean => {
    setErrors(next);
    const first = next.name ? nameRef : next.password ? passwordRef : next.repeat ? repeatRef : next.terms ? termsRef : null;
    first?.current?.focus();
    return first !== null;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    const fullName = name.trim();
    const problem = checkNewPassword(password, repeat);
    setFailureKey(null);
    const hasErrors = show({
      ...(fullName.length < MIN_NAME_LENGTH ? { name: t("join.nameRequired") } : {}),
      ...(problem === "tooShort" ? { password: t("reset.tooShort") } : {}),
      ...(problem === "mismatch" ? { repeat: t("reset.mismatch") } : {}),
      ...(isAccepted ? {} : { terms: t("join.termsError") }),
    });
    if (hasErrors) return;
    setIsBusy(true);
    const failure = await registerJoin({ token, fullName, password });
    if (failure === null) {
      /* The session moves JoinStep on. When only this call fails, the account exists: the sign-in form follows. */
      const session = await signInWithPassword(email, password);
      if (session.ok) return rememberEmail(email);
      return onChanged();
    }
    setIsBusy(false);
    if (failure === "notOpen" || failure === "accountExists") return onChanged();
    if (failure === "weakPassword") return void show({ password: t("reset.weak") });
    setFailureKey(failure === "tooMany" ? "join.tooMany" : "join.unavailable");
  };

  return (
    <>
      {failureKey ? <Notice tone="error">{t(failureKey)}</Notice> : null}
      <form className="pc-form" method="post" noValidate onSubmit={(event) => void submit(event)}>
        <TextField id="email" name="email" type="email" label={t("login.email")} autoComplete="username" value={email} readOnly />
        <TextField
          id="full-name"
          name="name"
          label={t("join.name")}
          autoComplete="name"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          readOnly={isBusy}
          error={errors.name}
          inputRef={nameRef}
          autoFocus
        />
        <PasswordField
          id="new-password"
          name="new-password"
          label={t("join.password")}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          readOnly={isBusy}
          error={errors.password}
          inputRef={passwordRef}
        />
        <PasswordField
          id="repeat-password"
          name="repeat-password"
          label={t("join.repeat")}
          autoComplete="new-password"
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
          readOnly={isBusy}
          error={errors.repeat}
          inputRef={repeatRef}
        />
        <div className={`pc-check${errors.terms ? " pc-check--error" : ""}`}>
          <input
            ref={termsRef}
            id="join-terms"
            type="checkbox"
            checked={isAccepted}
            onChange={(event) => setIsAccepted(event.target.checked)}
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={errors.terms ? "join-terms-error" : undefined}
          />
          <label htmlFor="join-terms">{t("join.terms")}</label>
          {errors.terms ? (
            <p className="pc-field__error" id="join-terms-error">
              <CircleAlert size={16} aria-hidden="true" />
              <span>{errors.terms}</span>
            </p>
          ) : null}
        </div>
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("join.submitting")}>
          {t("join.submit")}
        </Button>
      </form>
      <p className="pc-caption">{t("join.nextNote")}</p>
      <LegalLinks />
    </>
  );
}
