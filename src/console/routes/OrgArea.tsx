import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/authContext";
import { useOrg } from "../auth/orgContext";
import { RequireAal2 } from "../auth/RequireAal2";
import { RequireOrgRole } from "../auth/RequireOrgRole";
import { useIdleTimeout } from "../auth/useIdleTimeout";
import { AppShell } from "../components/shell/AppShell";
import { IdleDialog } from "../components/shell/IdleDialog";
import { pageFor } from "../components/shell/menu";
import { Notice } from "../components/ui/Notice";
import { signOut } from "../services/auth";
import { goTo, useConsoleLocation } from "./location";
import { rememberEmail } from "./login/emailMemory";
import { ComingSoonPage } from "./org/ComingSoonPage";
import { ForbiddenPage } from "./org/ForbiddenPage";
import { PATHS, withQuery } from "./paths";

/** Every signed-in console page: aal2 → chosen organization + role → shell; idle sign-out after 30 minutes. */
export function OrgArea() {
  const { t } = useTranslation("console");
  const { status, currentAal, email } = useAuth();
  const org = useOrg();
  const { path, href } = useConsoleLocation();
  const page = pageFor(path);
  const title = t(`menu.items.${page.titleKey}`);

  const end = useCallback(
    async (reason: "timeout" | "signout") => {
      if (reason === "timeout") rememberEmail(email);
      else org.clearOrg();
      await signOut();
      goTo(withQuery(PATHS.login, { reason, next: reason === "timeout" ? href : null }), { replace: true });
    },
    [email, href, org],
  );
  const idle = useIdleTimeout({ isEnabled: status === "signedIn" && currentAal === "aal2", onTimeout: () => void end("timeout") });
  const failed = (
    <div className="pc-centered">
      <Notice tone="error" icon="offline" action={<button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={() => void org.reload().catch(() => [])}>{t("common.retry")}</button>}>
        {t("notice.membershipsFailed")}
      </Notice>
    </div>
  );

  return (
    <RequireAal2>
      <RequireOrgRole roles={page.roles} failed={failed} forbidden={<AppShell title={title} onSignOut={() => void end("signout")}><ForbiddenPage allowed={page.roles} /></AppShell>}>
        <AppShell title={title} onSignOut={() => void end("signout")}>
          <ComingSoonPage pageTitle={title} icon={page.icon} isHome={path === PATHS.home} />
        </AppShell>
      </RequireOrgRole>
      <IdleDialog isOpen={idle.isWarning} secondsLeft={idle.secondsLeft} onKeep={idle.keepAlive} onSignOut={() => void end("signout")} />
    </RequireAal2>
  );
}
