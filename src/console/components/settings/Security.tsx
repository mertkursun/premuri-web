import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { useOrg } from "../../auth/orgContext";
import { keys } from "../../hooks/queryKeys";
import { clearRecoveryUse } from "../../routes/login/recoveryNotice";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { fetchFactors, fetchRecoveryRemaining, renewRecoveryCodes } from "../../services/auth";
import type { AuthFailure } from "../../services/authErrors";
import { BackupCodeList } from "../auth/BackupCodeList";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { LoadingState } from "../ui/states";
import { SettingsCard } from "./SettingsCard";

interface SecurityStatus {
  hasTotp: boolean;
  hasCodes: boolean;
  /** Unused backup codes; null when there are none or the count cannot be read. */
  remaining: number | null;
}

async function readStatus(): Promise<SecurityStatus> {
  const factors = await fetchFactors();
  if (!factors.ok) throw new Error(factors.failure);
  const left = factors.data.hasRecoveryCodes ? await fetchRecoveryRemaining() : null;
  return { hasTotp: factors.data.totpFactorId !== null, hasCodes: factors.data.hasRecoveryCodes, remaining: left?.ok ? left.data : null };
}

/** The project may not have backup codes switched on; that and an unknown refusal read the same to the user. */
const isUnavailable = (failure: AuthFailure): boolean => failure === "recovery_unavailable" || failure === "unknown";

/**
 * The signed-in person's own account: second step, backup codes, password. Every console role has it. In a demo organisation
 * the account is the shared visitor account: nothing of it is read, shown or offered for change.
 */
export function SecuritySection() {
  const { t } = useTranslation("console");
  const isDemo = useOrg().selected?.isDemo === true;
  if (isDemo) {
    return (
      <SettingsCard id="settings-security" title={t("settings.security.title")} lead={t("settings.security.demoLead")}>
        <Notice tone="info">{t("errors.org.ORG_DEMO_READ_ONLY")}</Notice>
      </SettingsCard>
    );
  }
  return <AccountSecurity />;
}

function AccountSecurity() {
  const { t } = useTranslation("console");
  const { userId } = useAuth();
  const status = useQuery<SecurityStatus>({ queryKey: keys.security(userId), queryFn: readStatus, staleTime: 0, gcTime: 0 });
  const [isOpen, setIsOpen] = useState(false);
  const codes = !status.data ? null : status.data.hasCodes ? (status.data.remaining === null ? t("settings.security.codesSet") : t("settings.security.codesLeft", { count: status.data.remaining })) : t("settings.security.codesNone");
  return (
    <SettingsCard id="settings-security" title={t("settings.security.title")} lead={t("settings.security.lead")}>
      {status.data ? (
        <dl className="pc-facts pc-num">
          <div><dt>{t("settings.security.twoStep")}</dt><dd>{t(status.data.hasTotp ? "settings.security.twoStepOn" : "settings.security.twoStepOff")}</dd></div>
          <div><dt>{t("settings.security.codes")}</dt><dd>{codes}</dd></div>
        </dl>
      ) : status.error ? (
        <Notice tone="error" icon="offline" action={<Button variant="outline" size="sm" onClick={() => void status.refetch()}>{t("common.retry")}</Button>}>{t("settings.security.unread")}</Notice>
      ) : (
        <LoadingState />
      )}
      {status.data ? <div><Button variant="outline" onClick={() => setIsOpen(true)}>{t(status.data.hasCodes ? "settings.security.renew" : "settings.security.create")}</Button></div> : null}
      <p className="pc-caption pc-measure">{t("settings.security.lostPhone")}</p>
      <p className="pc-caption pc-measure">
        {t("settings.security.password")}{" "}
        <ConsoleLink className="pc-link" to={PATHS.forgot}>{t("settings.security.passwordLink")}</ConsoleLink>
      </p>
      {isOpen && status.data ? <RenewDialog hasCodes={status.data.hasCodes} onClose={() => setIsOpen(false)} onRenewed={() => void status.refetch()} /> : null}
    </SettingsCard>
  );
}

type RenewState = { kind: "confirm" } | { kind: "busy" } | { kind: "codes"; codes: string[] } | { kind: "unavailable" } | { kind: "failed" };

function RenewDialog({ hasCodes, onClose, onRenewed }: { hasCodes: boolean; onClose: () => void; onRenewed: () => void }) {
  const { t } = useTranslation("console");
  const { email } = useAuth();
  const [state, setState] = useState<RenewState>({ kind: "confirm" });
  const renew = async () => {
    setState({ kind: "busy" });
    const result = await renewRecoveryCodes(hasCodes);
    if (!result.ok) return setState({ kind: isUnavailable(result.failure) ? "unavailable" : "failed" });
    clearRecoveryUse();
    onRenewed();
    setState({ kind: "codes", codes: result.data });
  };
  const isBusy = state.kind === "busy";
  return (
    <Dialog title={t(hasCodes ? "settings.security.renewTitle" : "settings.security.createTitle")} onClose={onClose} isLocked={isBusy}>
      {state.kind === "codes" ? (
        <>
          <p>{t("backup.lead")}</p>
          <BackupCodeList codes={state.codes} email={email ?? ""} />
        </>
      ) : (
        <p>{t(hasCodes ? "settings.security.renewBody" : "settings.security.createBody")}</p>
      )}
      {state.kind === "unavailable" ? <Notice tone="info">{t("backup.unavailable")}</Notice> : null}
      {state.kind === "failed" ? <Notice tone="error">{t("backup.failed")}</Notice> : null}
      <div className="pc-dialog__actions">
        {state.kind === "codes" ? (
          <Button onClick={onClose}>{t("settings.security.saved")}</Button>
        ) : (
          <>
            <Button variant="ghost" disabled={isBusy} onClick={onClose}>{t(state.kind === "unavailable" ? "common.close" : "common.cancel")}</Button>
            {state.kind === "unavailable" ? null : <Button isLoading={isBusy} onClick={() => void renew()}>{t(state.kind === "failed" ? "common.retry" : hasCodes ? "settings.security.renew" : "settings.security.create")}</Button>}
          </>
        )}
      </div>
    </Dialog>
  );
}
