import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GateState } from "./useScrollGate";
import "./HubGate.css";

interface HubGateProps {
  /** The scroll gate's state and its beats (see useScrollGate): the arrow is its answer. */
  state: GateState;
  beat: number;
  /** What scrolling on leads into, as a sentence; null when it is simply the rest of the page. */
  label: string | null;
  onGo: () => void;
}

/**
 * The foot of the hub (wide screens) and the scroll gate's face: the first wheel gesture is answered here instead of moving the page,
 * and it is then lit. While a story is offered it says which one the scroll leads into, and pressing it opens that story; otherwise
 * it is the arrow to the first section under the map.
 */
export default function HubGate({ state, beat, label, onGo }: HubGateProps) {
  const { t } = useTranslation("areas");
  return (
    <button type="button" className="hubgate" data-state={state} data-offer={label !== null} aria-label={label ? undefined : t("hub.scrollDown")} onClick={onGo}>
      {beat > 0 ? <span key={beat} className="hubgate__ring" aria-hidden="true" /> : null}
      <span key={`icon-${beat}`} className="hubgate__icon" data-beat={beat > 0}><ChevronDown size={22} aria-hidden="true" /></span>
      {label ? <span className="hubgate__text">{label}</span> : null}
    </button>
  );
}
