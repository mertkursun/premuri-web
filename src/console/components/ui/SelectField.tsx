import { ChevronDown, CircleAlert } from "lucide-react";

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: readonly { value: T; label: string; isDisabled?: boolean }[];
  disabled?: boolean;
  hint?: string;
  error?: string | null;
  onChange: (value: T) => void;
}

/** A labelled native select: keyboard, screen reader and touch behaviour come from the browser. */
export function SelectField<T extends string>({ id, label, value, options, disabled, hint, error, onChange }: SelectFieldProps<T>) {
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className={error ? "pc-field pc-field--error" : "pc-field"}>
      <label className="pc-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="pc-field__frame pc-select">
        <select
          id={id}
          className="pc-field__input"
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            const next = options.find((option) => option.value === event.target.value);
            if (next) onChange(next.value);
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.isDisabled}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </div>
      {hint ? (
        <p className="pc-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="pc-field__error" id={`${id}-error`}>
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
