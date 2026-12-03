import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { formatHour } from "../story/steps";
import "./ScrollClock.css";

const START_HOUR = 5;
const SIZE = 100;
const R = 40;

/** Page progress as a 24-hour mini dial (top right, desktop): the page is one day, this is where you are in it. */
export default function ScrollClock() {
  const isReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const label = useRef<HTMLSpanElement>(null);
  const angle = useTransform(scrollYProgress, (p) => p * 360);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (label.current) label.current.textContent = formatHour((START_HOUR + p * 24) % 24);
  });
  if (isReduced) return null;
  return (
    <div className="clock" aria-hidden="true">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(160,167,194,0.28)" strokeWidth="6" />
        <motion.circle
          cx="50" cy="50" r={R} fill="none" stroke="url(#clock-grad)" strokeWidth="6" strokeLinecap="round"
          style={{ pathLength: scrollYProgress, rotate: -90, transformOrigin: "50px 50px" }}
        />
        <motion.g style={{ rotate: angle, transformOrigin: "50px 50px" }}>
          <circle cx="50" cy="10" r="5" fill="var(--lamp)" />
        </motion.g>
        <defs>
          <linearGradient id="clock-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4f6bec" />
            <stop offset="0.5" stopColor="#7a5cf0" />
            <stop offset="1" stopColor="#d2559b" />
          </linearGradient>
        </defs>
      </svg>
      <span ref={label} className="clock__t serif-num">{formatHour(START_HOUR)}</span>
    </div>
  );
}
