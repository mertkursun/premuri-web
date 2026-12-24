import { AnimatePresence, motion } from "motion/react";
import { numberRoll } from "../../motion";

/** A counter whose change is visible without being announced one by one (§13.6). */
export function RollingNumber({ value }: { value: string }) {
  return (
    <span className="pc-roll pc-num">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={value} variants={numberRoll} initial="hidden" animate="shown" exit="gone">
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
