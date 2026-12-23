import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const SECOND_MS = 1000;

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * "Yeniden gönder · 0:42" (DESIGN-CONSOLE §7 ResendTimer): while counting it stays focusable with `aria-disabled` and
 * the remaining time in its label; when ready a polite status says so.
 */
export function ResendTimer({ startedAt, waitSeconds, onResend }: { startedAt: number; waitSeconds: number; onResend: () => void }) {
  const { t } = useTranslation("console");
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, waitSeconds - Math.floor((now - startedAt) / SECOND_MS));
  useEffect(() => {
    if (left === 0) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => window.clearInterval(timer);
  }, [left]);
  const isWaiting = left > 0;
  return (
    <div className="pc-resend">
      <button type="button" className="pc-btn pc-btn--outline pc-btn--md" aria-disabled={isWaiting || undefined} onClick={() => !isWaiting && onResend()}>
        <span className="pc-num">{isWaiting ? t("forgot.resendIn", { time: clock(left) }) : t("forgot.resend")}</span>
      </button>
      <span className="visually-hidden" role="status">
        {isWaiting ? "" : t("forgot.resendReady")}
      </span>
    </div>
  );
}
