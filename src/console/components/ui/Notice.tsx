import { Check, CircleAlert, Clock, Info, Lock, Smartphone, TriangleAlert, WifiOff, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { noticeEnter } from "../../motion";

export type NoticeTone = "info" | "error" | "lock" | "success" | "warning";
export type NoticeIcon = "info" | "error" | "lock" | "success" | "warning" | "clock" | "offline" | "phone";

const ICONS: Record<NoticeIcon, LucideIcon> = {
  info: Info,
  error: CircleAlert,
  lock: Lock,
  success: Check,
  warning: TriangleAlert,
  clock: Clock,
  offline: WifiOff,
  phone: Smartphone,
};

interface NoticeProps {
  tone: NoticeTone;
  icon?: NoticeIcon;
  children: ReactNode;
  action?: ReactNode;
}

/**
 * AuthNotice (DESIGN-CONSOLE §7): info and success are polite status messages, error and lock are alerts. Always icon +
 * text, never colour alone.
 */
export function Notice({ tone, icon, children, action }: NoticeProps) {
  const Icon = ICONS[icon ?? tone];
  const isUrgent = tone === "error" || tone === "lock";
  return (
    <motion.div className={`pc-notice pc-notice--${tone}`} role={isUrgent ? "alert" : "status"} variants={noticeEnter} initial="hidden" animate="shown">
      <Icon className="pc-notice__icon" size={20} aria-hidden="true" />
      <div className="pc-notice__body">
        <p>{children}</p>
        {action ? <div className="pc-notice__action">{action}</div> : null}
      </div>
    </motion.div>
  );
}
