import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { doorStep } from "../../motion";
import { Preferences } from "../ui/Preferences";
import { NightDoor } from "./NightDoor";

interface AuthLayoutProps {
  /** Changes with the step; drives the slide (§13.13 "Adım değişimi"). */
  stepKey: string;
  /** Position of the step in the flow; a lower index than before slides the other way. */
  stepIndex: number;
  children: ReactNode;
}

/** Night door + form column (DESIGN-CONSOLE §7 AuthLayout). The door stays mounted across steps; only the column changes. */
export function AuthLayout({ stepKey, stepIndex, children }: AuthLayoutProps) {
  const [previous, setPrevious] = useState(stepIndex);
  const [direction, setDirection] = useState(1);
  if (previous !== stepIndex) {
    setDirection(stepIndex > previous ? 1 : -1);
    setPrevious(stepIndex);
  }
  return (
    <div className="pc-auth">
      <NightDoor />
      <div className="pc-auth__column">
        <div className="pc-auth__bar">
          <Preferences />
        </div>
        <main className="pc-auth__main" id="pc-main">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div key={stepKey} className="pc-auth__step" custom={direction} variants={doorStep} initial="enter" animate="center" exit="exit">
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
