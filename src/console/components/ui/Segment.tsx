interface SegmentProps<T extends string> {
  label: string;
  value: T | null;
  options: readonly { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}

/** Exclusive views as toggle buttons with their counts. */
export function Segment<T extends string>({ label, value, options, onChange }: SegmentProps<T>) {
  return (
    <div className="pc-segment pc-segment--views" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" className="pc-segment__item" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
          {option.count === undefined ? null : <span className="pc-segment__count pc-num">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
