import { useCallback, useState, type FocusEvent, type MouseEvent } from "react";

/** Where the label of a folded rail item is shown: beside the icon, outside the rail. */
export interface RailTip {
  label: string;
  top: number;
  left: number;
}

const TIP_GAP = 10;
/** The rail shows icons only below this width (72 px folded, by choice or on a mid-width screen). */
const ICON_RAIL_MAX_WIDTH = 120;

const tipFor = (target: EventTarget | null): RailTip | null => {
  if (!(target instanceof Element)) return null;
  const item = target.closest<HTMLElement>("[data-rail-tip]");
  const label = item?.dataset.railTip;
  if (!item || !label) return null;
  const rail = item.closest(".pc-rail");
  if (!rail || rail.getBoundingClientRect().width > ICON_RAIL_MAX_WIDTH) return null;
  const box = item.getBoundingClientRect();
  return { label, top: box.top + box.height / 2, left: box.right + TIP_GAP };
};

/** Label tips for the icon rail: one delegated listener set on the rail; an open rail shows none. */
export function useRailTip(isEnabled: boolean) {
  const [tip, setTip] = useState<RailTip | null>(null);
  const show = useCallback((event: MouseEvent | FocusEvent) => setTip(isEnabled ? tipFor(event.target) : null), [isEnabled]);
  const hide = useCallback(() => setTip(null), []);
  return {
    tip: isEnabled ? tip : null,
    handlers: { onMouseOver: show, onFocus: show, onMouseLeave: hide, onBlur: hide, onClick: hide },
  };
}
