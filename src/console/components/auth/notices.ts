import type { LoginReason, StepStop } from "../../auth/useLoginSteps";
import type { NoticeIcon, NoticeTone } from "../ui/Notice";

export interface NoticeSpec {
  tone: NoticeTone;
  icon: NoticeIcon;
  /** Key in the `console` namespace. */
  messageKey: string;
  /** Extra action under the text. */
  action?: "reset" | "getApp";
}

/** The login page's notices (DESIGN-CONSOLE §8.1 table G2–G8). */
export function noticeForStop(stop: StepStop): NoticeSpec {
  switch (stop) {
    case "invalid_credentials":
      return { tone: "error", icon: "error", messageKey: "notice.invalid_credentials" };
    case "email_not_confirmed":
      return { tone: "error", icon: "error", messageKey: "notice.email_not_confirmed" };
    case "rate_limited":
      return { tone: "lock", icon: "lock", messageKey: "notice.rate_limited", action: "reset" };
    case "banned":
    case "revoked":
      return { tone: "lock", icon: "lock", messageKey: "notice.revoked" };
    case "no_console_role":
      return { tone: "info", icon: "phone", messageKey: "notice.no_console_role", action: "getApp" };
    case "network":
      return { tone: "error", icon: "offline", messageKey: "notice.network" };
    case "config":
      return { tone: "error", icon: "error", messageKey: "notice.config" };
    case "membershipsFailed":
      return { tone: "error", icon: "offline", messageKey: "notice.membershipsFailed" };
    default:
      return { tone: "error", icon: "error", messageKey: "notice.unknown" };
  }
}

const REASONS: Readonly<Record<LoginReason, NoticeSpec>> = {
  timeout: { tone: "info", icon: "clock", messageKey: "notice.timeout" },
  signout: { tone: "success", icon: "success", messageKey: "notice.signout" },
  password: { tone: "success", icon: "success", messageKey: "notice.passwordChanged" },
  revoked: noticeForStop("revoked"),
  no_console_role: noticeForStop("no_console_role"),
};

export function noticeForReason(reason: string | null): NoticeSpec | null {
  return reason && reason in REASONS ? REASONS[reason as LoginReason] : null;
}
