import type { ReactNode } from "react";
import { useMedia } from "../../../hooks/useMedia";
import { DRAWER_PANEL } from "../../lib/breakpoints";
import { Drawer } from "./Drawer";

interface DetailPanelProps {
  isOpen: boolean;
  label: string;
  onClose: () => void;
  /** The control that opened what is shown now. */
  returnFocus: () => HTMLElement | null;
  /** Gets the close action for its own close button. */
  children: (close: () => void) => ReactNode;
}

/** A detail beside its list from 1280 px, a 440 px drawer below (DESIGN-CONSOLE §5, §7). */
export function DetailPanel({ isOpen, label, onClose, returnFocus, children }: DetailPanelProps) {
  const isDrawer = useMedia(DRAWER_PANEL);
  if (isDrawer) {
    return (
      <Drawer side="end" isOpen={isOpen} label={label} onClose={onClose} returnFocus={returnFocus}>
        {children(onClose)}
      </Drawer>
    );
  }
  if (!isOpen) return null;
  const close = () => {
    onClose();
    returnFocus()?.focus();
  };
  return (
    <div
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      {children(close)}
    </div>
  );
}
