import { ChevronDown } from "lucide-react";

interface FilterSelectProps {
  id: string;
  label: string;
  /** Null = no filter. */
  value: string | null;
  options: readonly { value: string; label: string }[];
  allLabel: string;
  onChange: (value: string | null) => void;
}

/** A compact, labelled native select for a list filter with many possible values (teams, areas). */
export function FilterSelect({ id, label, value, options, allLabel, onChange }: FilterSelectProps) {
  const current = options.some((option) => option.value === value) ? (value ?? "") : "";
  return (
    <div className="pc-filterselect">
      <label htmlFor={id}>{label}</label>
      <span className="pc-filterselect__frame">
        <select id={id} value={current} onChange={(event) => onChange(event.target.value || null)}>
          <option value="">{allLabel}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </span>
    </div>
  );
}
