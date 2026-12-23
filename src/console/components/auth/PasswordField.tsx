import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes, type KeyboardEvent, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { TextField } from "../ui/TextField";

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> {
  id: string;
  label: string;
  error?: string | null;
  hint?: string;
  inputRef?: Ref<HTMLInputElement>;
}

/** Password with a show toggle (`aria-pressed`, focus stays in the field) and a neutral Caps Lock note (DESIGN-CONSOLE §8.1). */
export function PasswordField({ id, label, error, hint, onKeyUp, ...input }: PasswordFieldProps) {
  const { t } = useTranslation("console");
  const [isVisible, setIsVisible] = useState(false);
  const [isCapsOn, setIsCapsOn] = useState(false);
  const readCaps = (event: KeyboardEvent<HTMLInputElement>) => {
    setIsCapsOn(event.getModifierState("CapsLock"));
    onKeyUp?.(event);
  };
  const note = (
    <>
      {hint ? <span>{hint}</span> : null}
      <span aria-live="polite">{isCapsOn ? t("login.capsLock") : ""}</span>
    </>
  );
  return (
    <TextField
      id={id}
      label={label}
      type={isVisible ? "text" : "password"}
      error={error}
      hint={note}
      onKeyUp={readCaps}
      autoCapitalize="none"
      spellCheck={false}
      trailing={
        <button
          type="button"
          className="pc-field__eye"
          aria-label={t("login.showPassword")}
          aria-pressed={isVisible}
          aria-controls={id}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setIsVisible((was) => !was)}
        >
          {isVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      }
      {...input}
    />
  );
}
