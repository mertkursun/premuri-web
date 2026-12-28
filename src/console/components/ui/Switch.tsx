import { useId } from "react";

interface SwitchProps {
  label: string;
  hint?: string;
  /** The state in words ("Açık" / "Kapalı"), shown before the toggle; the toggle itself tells it to a screen reader. */
  stateLabel?: string;
  isOn: boolean;
  isDisabled?: boolean;
  onChange: (isOn: boolean) => void;
}

export function Switch({ label, hint, stateLabel, isOn, isDisabled = false, onChange }: SwitchProps) {
  const id = useId();
  const toggle = (
    <button type="button" role="switch" className="pc-toggle" aria-checked={isOn} aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined} disabled={isDisabled} onClick={() => onChange(!isOn)}>
      <span className="pc-toggle__knob" aria-hidden="true" />
    </button>
  );
  return (
    <div className="pc-switchrow">
      <div>
        <span id={`${id}-label`}>{label}</span>
        {hint ? <p className="pc-caption" id={`${id}-hint`}>{hint}</p> : null}
      </div>
      {stateLabel ? (
        <span className="pc-switchrow__end">
          <span className="pc-caption pc-switchrow__state" aria-hidden="true">{stateLabel}</span>
          {toggle}
        </span>
      ) : toggle}
    </div>
  );
}
