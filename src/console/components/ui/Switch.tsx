import { useId } from "react";

interface SwitchProps { label: string; hint?: string; isOn: boolean; isDisabled?: boolean; onChange: (isOn: boolean) => void }

export function Switch({ label, hint, isOn, isDisabled = false, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div className="pc-switchrow">
      <div>
        <span id={`${id}-label`}>{label}</span>
        {hint ? <p className="pc-caption" id={`${id}-hint`}>{hint}</p> : null}
      </div>
      <button type="button" role="switch" className="pc-toggle" aria-checked={isOn} aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined} disabled={isDisabled} onClick={() => onChange(!isOn)}>
        <span className="pc-toggle__knob" aria-hidden="true" />
      </button>
    </div>
  );
}
