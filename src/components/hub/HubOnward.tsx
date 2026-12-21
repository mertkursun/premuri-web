import { ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Area } from "../../config/areas";
import "./HubOnward.css";

const ONWARD = {
  /** The bar fills while the zone's top travels between these shares of the viewport height. */
  from: 1,
  to: 0.45,
  /** Only a scroll the visitor is making counts (a finger or a wheel this recently), never one the page or the focus made. */
  inputMs: 3000,
  /** Coming back from a story: the momentum of its last scroll cannot carry into the next one. */
  quietMs: 1200,
} as const;
const INPUTS = ["touchstart", "touchmove", "wheel"] as const;

interface HubOnwardProps {
  area: Area;
  /** Scrolling still leads into the story (the visitor has not left the map). */
  isOn: boolean;
  isReturning: boolean;
  /** The scroll has got there: opens the story; answers whether it did. */
  onPass: () => boolean;
  /** The card was pressed. */
  onOpen: () => void;
}

/**
 * The foot of the hub where no wheel gate can stand (touch, narrow screens): a card that names the story the scroll leads into and
 * a bar that fills as the visitor keeps scrolling; full, the story opens. Nothing is held: it is the page's own scroll, and keys,
 * focus and scripted scrolls pass it by. Pressing the card opens the story too.
 */
export default function HubOnward({ area, isOn, isReturning, onPass, onOpen }: HubOnwardProps) {
  const { t } = useTranslation("areas");
  const zone = useRef<HTMLDivElement>(null);
  const pass = useRef(onPass);
  useEffect(() => { pass.current = onPass; }, [onPass]);

  useEffect(() => {
    const node = zone.current;
    if (!node || !isOn) return undefined;
    const quietUntil = performance.now() + (isReturning ? ONWARD.quietMs : 0);
    const seen = { inputAt: -Infinity, y: window.scrollY, hasPassed: false };
    const onInput = (): void => { seen.inputAt = performance.now(); };
    const onScroll = (): void => {
      const height = window.innerHeight;
      const share = Math.min(1, Math.max(0, (height * ONWARD.from - node.getBoundingClientRect().top) / (height * (ONWARD.from - ONWARD.to))));
      node.style.setProperty("--onward", share.toFixed(3));
      const isDown = window.scrollY > seen.y;
      seen.y = window.scrollY;
      const now = performance.now();
      if (seen.hasPassed || share < 1 || !isDown || now < quietUntil || now - seen.inputAt > ONWARD.inputMs) return;
      seen.hasPassed = pass.current();
    };
    INPUTS.forEach((name) => window.addEventListener(name, onInput, { passive: true }));
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      INPUTS.forEach((name) => window.removeEventListener(name, onInput));
      window.removeEventListener("scroll", onScroll);
      node.style.removeProperty("--onward");
    };
  }, [isOn, isReturning]);

  const { id, Icon } = area;
  return (
    <div ref={zone} className="onward" data-area={id} data-on={isOn}>
      <button type="button" className="onward__card" onClick={onOpen}>
        <span className="onward__icon"><Icon size={19} aria-hidden="true" /></span>
        <span className="onward__words">
          {isOn ? <span className="onward__hint">{t("hub.keepScrolling")}</span> : null}
          <strong>{t(`items.${id}.short`)}</strong>
        </span>
        <ChevronDown size={20} aria-hidden="true" className="onward__arrow" />
        <span className="onward__bar" aria-hidden="true" />
      </button>
    </div>
  );
}
