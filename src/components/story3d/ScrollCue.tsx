import { ArrowDown } from "lucide-react";
import { useReducedMotion } from "motion/react";
import "./ScrollCue.css";

/** Share of a viewport one press moves the story on: enough to bring the first stop's panel up. */
const STEP = 1;

/** A visible "scroll down" cue at the foot of a story's opening that also works as a button: one press brings the first stop. */
export default function ScrollCue({ label }: { label: string }) {
  const isReduced = useReducedMotion();
  const go = () => window.scrollBy({ top: window.innerHeight * STEP, behavior: isReduced ? "auto" : "smooth" });
  return (
    <button type="button" className="scrollcue" onClick={go}>
      <span className="scrollcue__label">{label}</span>
      <span className="scrollcue__icon" aria-hidden="true"><ArrowDown size={20} strokeWidth={2.25} /></span>
    </button>
  );
}
