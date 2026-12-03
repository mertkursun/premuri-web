import { useInView } from "motion/react";
import { useRef } from "react";
import PhoneFrame from "./PhoneFrame";
import { SCREENS, type ScreenKey } from "./registry";

interface AppPhoneProps {
  screen: ScreenKey;
  label: string;
  /** Overrides the in-view detection (the pinned story drives it by scroll). */
  live?: boolean;
  className?: string;
}

/** A mock app screen inside the phone frame; its animations play while it is on screen. */
export default function AppPhone({ screen, label, live, className }: AppPhoneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { amount: 0.45 });
  const Screen = SCREENS[screen];
  return (
    <div ref={ref} className={className}>
      <PhoneFrame label={label}>
        <Screen live={live ?? isInView} />
      </PhoneFrame>
    </div>
  );
}
