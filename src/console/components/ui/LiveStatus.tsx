import { useTranslation } from "react-i18next";
import { useLiveAlerts } from "../../hooks/liveContext";

/** "Live" / "Reconnecting" / "No live connection" (DESIGN-CONSOLE §8.0). Text carries the state, the dot only repeats it. */
export function LiveStatus() {
  const { t } = useTranslation("console");
  const { state } = useLiveAlerts();
  return (
    <span className={`pc-live pc-live--${state}`} role="status">
      <span className="pc-live__dot" aria-hidden="true" />
      <span className="pc-live__label">{t(`live.${state}`)}</span>
    </span>
  );
}
