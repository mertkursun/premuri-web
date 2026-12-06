import { useInView } from "motion/react";
import { useRef, type CSSProperties, type ComponentPropsWithoutRef } from "react";
import { REVEAL } from "./scrollLinked";
import "./Reveal.css";

type Tag = "div" | "p" | "li" | "ul" | "ol" | "article" | "span";
interface RevealProps extends ComponentPropsWithoutRef<"div"> {
  as?: Tag;
  /** Place in a group: each step waits one `--reveal-stagger` longer. */
  index?: number;
  /** Where it comes from: below (the default) or the trailing side. */
  from?: "below" | "side";
}

/**
 * One piece of a section that enters as it scrolls into view: it rises (or comes in from the side) and fades, once. The motion is a
 * CSS transition on transform and opacity (no layout shift, nothing per frame in script); with reduced motion it is simply there.
 */
export default function Reveal({ as = "div", index = 0, from = "below", className = "", style, children, ...rest }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isIn = useInView(ref, { once: true, amount: REVEAL.amount });
  /* Every tag it can be is a plain element: typed as the div, which has the widest props of them. */
  const Tag = as as "div";
  return (
    <Tag ref={ref} className={`reveal ${className}`} data-reveal={isIn ? "in" : "out"} data-from={from} style={{ ...style, "--reveal-index": index } as CSSProperties} {...rest}>
      {children}
    </Tag>
  );
}
