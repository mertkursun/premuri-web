import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useIdleTimeout } from "../console/auth/useIdleTimeout";
import { Button } from "../console/components/ui/Button";
import { Dialog } from "../console/components/ui/Dialog";
import { TotpForm } from "./auth/TotpForm";
import type { Admin, LeaveNotice } from "./auth/useGate";
import { IdleDialog } from "./components/IdleDialog";
import { Shell } from "./components/Shell";
import { AuditPage } from "./routes/audit/AuditPage";
import { createCaller, sendAdmin } from "./services/call";

const IDLE_MS = 15 * 60 * 1000;

interface SignedInProps {
  admin: Admin;
  onLeave: (notice: LeaveNotice) => void;
}

/** Everything behind the gate: idle sign-out and the TOTP window for actions that ask for a fresh code. */
export function SignedIn({ admin, onLeave }: SignedInProps) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState<((ok: boolean) => void) | null>(null);
  const [call] = useState(() =>
    createCaller({
      send: sendAdmin,
      askTotp: () => new Promise<boolean>((resolve) => setAnswer(() => resolve)),
      onExpired: () => onLeave("expired"),
    }),
  );
  const onTimeout = useCallback(() => onLeave("idle"), [onLeave]);
  const idle = useIdleTimeout({ isEnabled: true, onTimeout, timeoutMs: IDLE_MS });
  const close = (ok: boolean) => {
    answer?.(ok);
    setAnswer(null);
  };
  return (
    <Shell title={t("audit.title")} email={admin.email} onSignOut={() => onLeave(null)}>
      <AuditPage call={call} />
      {answer ? (
        <Dialog title={t("reauth.title")} onClose={() => close(false)}>
          <p>{t("reauth.lead")}</p>
          <TotpForm onVerified={() => close(true)} secondary={<Button variant="ghost" onClick={() => close(false)}>{t("common.cancel")}</Button>} />
        </Dialog>
      ) : null}
      {idle.isWarning ? <IdleDialog secondsLeft={idle.secondsLeft} onKeep={idle.keepAlive} onSignOut={() => onLeave(null)} /> : null}
    </Shell>
  );
}
