import { ChevronDown } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useIsDesktop } from "../../hooks/useMedia";
import { useScrollGate } from "./useScrollGate";
import "./HubGate.css";

interface HubGateProps {
  /** The visitor has just come back from a story: the momentum of that story's last scroll must not carry into the sections. */
  isReturning: boolean;
  /** Id of the first section under the hub. */
  target: string;
}

/**
 * The arrow at the foot of the hub. It says there is more below, and it is the hub's scroll gate: the first wheel gesture lights it
 * (see useScrollGate) instead of sliding the page away from the map. Pressing it goes to the first section. With reduced motion, on
 * touch and on narrow screens there is no gate.
 */
export default function HubGate({ isReturning, target }: HubGateProps) {
  const { t } = useTranslation("areas");
  const isReduced = Boolean(useReducedMotion());
  const isWide = useIsDesktop();
  const { state, beat, open } = useScrollGate(isWide && !isReduced, isReturning);
  const go = (): void => {
    open();
    document.getElementById(target)?.scrollIntoView({ behavior: isReduced ? "auto" : "smooth", block: "start" });
  };
  return (
    <button type="button" className="hubgate" data-state={state} aria-label={t("hub.scrollDown")} onClick={go}>
      {beat > 0 ? <span key={beat} className="hubgate__ring" aria-hidden="true" /> : null}
      <span key={`icon-${beat}`} className="hubgate__icon" data-beat={beat > 0}><ChevronDown size={22} aria-hidden="true" /></span>
    </button>
  );
}
