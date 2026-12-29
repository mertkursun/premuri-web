interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function SelectField({ id, label, value, options, disabled, onChange }: SelectFieldProps) {
  return (
    <div className="pc-field">
      <label className="pc-field__label" htmlFor={id}>{label}</label>
      <div className="pc-field__frame">
        <select id={id} className="pc-field__input" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>
    </div>
  );
}
