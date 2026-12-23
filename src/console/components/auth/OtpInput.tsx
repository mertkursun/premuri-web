import { CircleAlert } from "lucide-react";
import { forwardRef, useState, type ChangeEvent } from "react";

import { OTP_LENGTH, toDigits } from "./format";

const GROUP = 3;

interface OtpInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (digits: string) => void;
  /** Called once the sixth digit arrives (DESIGN-CONSOLE §8.2: sends itself, the button stays). */
  onComplete?: (digits: string) => void;
  error?: string | null;
  hint?: string | null;
  isBusy?: boolean;
}

/**
 * One real `<input autocomplete="one-time-code">`; the six cells are drawing only (`aria-hidden`). Paste is free and
 * the browser / password manager can fill it (DESIGN-CONSOLE §7 OtpInput).
 */
export const OtpInput = forwardRef<HTMLInputElement, OtpInputProps>(function OtpInput(
  { id, label, value, onChange, onComplete, error, hint, isBusy = false },
  ref,
) {
  const [isFocused, setIsFocused] = useState(false);
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const handle = (event: ChangeEvent<HTMLInputElement>) => {
    const digits = toDigits(event.target.value);
    onChange(digits);
    if (digits.length === OTP_LENGTH && digits !== value) onComplete?.(digits);
  };
  const cells = Array.from({ length: OTP_LENGTH }, (_, index) => value[index] ?? "");
  const caret = Math.min(value.length, OTP_LENGTH - 1);
  return (
    <div className={`pc-otp${error ? " pc-otp--error" : ""}`}>
      <label className="pc-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="pc-otp__box">
        <input
          ref={ref}
          id={id}
          name="code"
          className="pc-otp__input"
          value={value}
          onChange={handle}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={OTP_LENGTH + 2}
          readOnly={isBusy}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        />
        <div className="pc-otp__cells" aria-hidden="true">
          {cells.map((digit, index) => (
            <span
              key={index}
              className={["pc-otp__cell", digit ? "is-filled" : "", isFocused && index === caret ? "is-caret" : "", index === GROUP ? "is-group" : ""]
                .filter(Boolean)
                .join(" ")}
            >
              {digit ? <span key={`${index}-${digit}`} className="pc-otp__digit">{digit}</span> : null}
            </span>
          ))}
        </div>
      </div>
      {hint ? (
        <p className="pc-field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="pc-field__error" id={errorId}>
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
});
