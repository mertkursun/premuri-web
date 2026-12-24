import { Loader } from "lucide-react";
import { motion, type HTMLMotionProps } from "motion/react";
import type { ReactNode } from "react";
import { DUR, EASE_OUT } from "../../motion";

export type ButtonVariant = "primary" | "soft" | "outline" | "ghost" | "danger" | "danger-outline";

interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: ButtonVariant;
  size?: "md" | "lg" | "sm";
  isBlock?: boolean;
  /** Keeps the width, shows a spinner and the loading label; the button stays focusable. */
  isLoading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

const PRESS = { scale: 0.96, transition: { duration: DUR.quick, ease: EASE_OUT } };

/** DESIGN-CONSOLE §7 Button. Press scales to 0.96 on primary, soft and outline only, never while disabled or loading. */
export function Button({ variant = "primary", size = "md", isBlock = false, isLoading = false, loadingLabel, children, className, disabled, type = "button", ...rest }: ButtonProps) {
  const canPress = variant !== "ghost" && !disabled && !isLoading;
  const classes = ["pc-btn", `pc-btn--${variant}`, `pc-btn--${size}`, isBlock ? "pc-btn--block" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <motion.button
      type={type}
      className={classes}
      disabled={disabled}
      aria-busy={isLoading || undefined}
      whileTap={canPress ? PRESS : undefined}
      {...rest}
    >
      {isLoading ? (
        <>
          <Loader className="pc-spin" size={16} aria-hidden="true" />
          <span>{loadingLabel ?? children}</span>
        </>
      ) : (
        children
      )}
    </motion.button>
  );
}
