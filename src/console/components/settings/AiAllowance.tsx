import { LayoutDashboard, Smartphone } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import { renewsText } from "../../lib/aiModel";
import type { AiState } from "../../services/consoleAi";

/** The two places the switch opens. */
export function AiPlaces() {
  const { t } = useTranslation(AI_NS);
  const rows = [
    { key: "console", icon: LayoutDashboard },
    { key: "mobile", icon: Smartphone },
  ] as const;
  return (
    <ul className="pc-aiplaces">
      {rows.map(({ key, icon: Icon }) => (
        <li key={key} className="pc-softrow">
          <span className="pc-softrow__icon" aria-hidden="true"><Icon size={18} /></span>
          <div>
            <p><strong>{t(`settings.${key}`)}</strong></p>
            <p className="pc-caption">{t(`settings.${key}Text`)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** This month's requests of the organisation. */
export function AiAllowance({ state }: { state: AiState }) {
  const { t } = useTranslation(AI_NS);
  const labelId = useId();
  if (state.limit <= 0) return null;
  const used = Math.min(state.used, state.limit);
  const text = t("settings.used", { used: state.used, limit: state.limit });
  return (
    <div className="pc-aiallowance">
      <p id={labelId} className="pc-caption">{t("settings.allowance")}</p>
      <div className="pc-aiallowance__track" role="progressbar" aria-labelledby={labelId} aria-valuemin={0} aria-valuemax={state.limit} aria-valuenow={used} aria-valuetext={text}>
        <span style={{ width: `${(used / state.limit) * 100}%` }} />
      </div>
      <p className="pc-num">{text}</p>
      <p className="pc-caption">{renewsText(t, state.resetsOn)}</p>
      {state.used >= state.limit ? <p className="pc-caption">{t("settings.exhausted")}</p> : null}
    </div>
  );
}
