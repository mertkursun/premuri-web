import { ChevronDown } from "lucide-react";

interface PickSelectProps { id: string; label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void }

/** A compact, labelled native select for a choice that always has a value (which facility, which unit). */
export function PickSelect({ id, label, value, options, onChange }: PickSelectProps) {
  return (
    <div className="pc-filterselect">
      <label htmlFor={id}>{label}</label>
      <span className="pc-filterselect__frame">
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </span>
    </div>
  );
}
