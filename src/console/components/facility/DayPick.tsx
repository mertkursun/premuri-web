interface DayPickProps { id: string; label: string; value: string; min?: string; max?: string; isDisabled?: boolean; kind?: "date" | "month"; onChange: (value: string) => void }

/** A compact, labelled native day (or month) field for a page bar. An emptied field keeps the day it had. */
export function DayPick({ id, label, value, min, max, isDisabled = false, kind = "date", onChange }: DayPickProps) {
  return (
    <div className="pc-filterselect pc-dayfield">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={kind}
        value={value}
        min={min}
        max={max}
        disabled={isDisabled}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value);
        }}
      />
    </div>
  );
}
