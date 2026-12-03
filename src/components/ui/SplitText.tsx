import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import "./SplitText.css";

interface SplitTextProps {
  text: string;
  as?: "h1" | "h2";
  id?: string;
  className?: string;
  /** "load" plays on mount (hero); "view" plays when scrolled into view. */
  when?: "load" | "view";
  delay?: number;
}

const STAGGER = 0.055;
const EASE = [0.2, 0, 0, 1] as const;

/** Headline that rises word by word out of a mask. Screen readers get the plain text once. */
export default function SplitText({ text, as = "h2", id, className, when = "view", delay = 0 }: SplitTextProps) {
  const isReduced = useReducedMotion();
  const ref = useRef<HTMLHeadingElement>(null);
  // Observe the heading itself: the translated words sit outside their mask and would never intersect.
  const isInView = useInView(ref, { once: true, amount: 0.6 });
  const isShown = when === "load" || isInView;
  const Tag = as;
  if (isReduced) return <Tag id={id} className={className}>{text}</Tag>;
  const words = text.split(" ");
  return (
    <Tag id={id} className={className} ref={ref}>
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true">
        {words.map((word, i) => (
          <span key={`${word}-${i}`}>
            <span className="split__mask">
              <motion.span
                className="split__word"
                initial={{ y: "108%", rotate: 5 }}
                animate={isShown ? { y: 0, rotate: 0 } : undefined}
                transition={{ duration: 0.85, delay: delay + i * STAGGER, ease: EASE }}
              >
                {word}
              </motion.span>
            </span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </Tag>
  );
}
