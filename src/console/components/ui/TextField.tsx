import { CircleAlert } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, Ref } from "react";

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: string;
  error?: string | null;
  hint?: ReactNode;
  /** Rendered inside the field frame after the input (e.g. the show-password button). */
  trailing?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
}

/** Label above, error below with an icon, `aria-invalid` + `aria-describedby` (DESIGN-CONSOLE §7 TextField, §10 Formlar). */
export function TextField({ id, label, error, hint, trailing, inputRef, className, "aria-describedby": extraDescribedBy, ...input }: TextFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [extraDescribedBy, hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={["pc-field", error ? "pc-field--error" : "", className ?? ""].filter(Boolean).join(" ")}>
      <label className="pc-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="pc-field__frame">
        <input ref={inputRef} id={id} className="pc-field__input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
        {trailing}
      </div>
      {hint ? (
        <div className="pc-field__hint" id={hintId}>
          {hint}
        </div>
      ) : null}
      {error ? (
        <p className="pc-field__error" id={errorId}>
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
