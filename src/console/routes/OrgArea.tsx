import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/authContext";
import { useOrg } from "../auth/orgContext";
import { purgeSession } from "../auth/purge";
import { RequireAal2 } from "../auth/RequireAal2";
import { RequireOrgRole } from "../auth/RequireOrgRole";
import { useIdleTimeout } from "../auth/useIdleTimeout";
import { AppShell } from "../components/shell/AppShell";
import { IdleDialog } from "../components/shell/IdleDialog";
import { pageFor } from "../components/shell/menu";
import { Notice } from "../components/ui/Notice";
import { LoadingState } from "../components/ui/states";
import { useImportPage } from "../hooks/useImportPage";
import { useInspectionPage } from "../hooks/useInspectionPage";
import { useFacilityPage } from "../hooks/facility/useFacilityMode";
import { FacilityWords } from "../i18n/FacilityWords";
import { signOut } from "../services/auth";
import { goTo, useConsoleLocation } from "./location";
import { rememberEmail } from "./login/emailMemory";
import { ForbiddenPage } from "./org/ForbiddenPage";
import { LiveAlertsProvider, OrgPage } from "./org/OrgPages";
import { PATHS, withQuery } from "./paths";

/** Every signed-in console page, in the words of the chosen organization (see `FacilityWords`). */
export function OrgArea() {
  return (
    <FacilityWords>
      <OrgAreaPages />
    </FacilityWords>
  );
}

/** aal2 → chosen organization + role → shell; idle sign-out after 30 minutes. */
function OrgAreaPages() {
  const { t } = useTranslation("console");
  const { status, currentAal, email } = useAuth();
  const org = useOrg();
  const { path, href } = useConsoleLocation();
  /* Null for every organisation that is not in facility mode: then the address is what it always was. */
  const facilityPage = useFacilityPage(path);
  /* The same for the list import while its switch is off. */
  const importPage = useImportPage(path);
  const inspectionPage = useInspectionPage(path);
  const page = facilityPage ?? importPage ?? inspectionPage ?? pageFor(path);
  const title = t(facilityPage ? facilityPage.titleKey : `menu.items.${page.titleKey}`);

  const queryClient = useQueryClient();
  const [isEnding, setIsEnding] = useState(false);

  const end = useCallback(
    async (reason: "timeout" | "signout") => {
      /* A demo visitor has no address to come back with, and the next person in this tab must not find the demo chosen. */
      const isDemo = org.selected?.isDemo === true;
      if (reason === "timeout" && !isDemo) rememberEmail(email);
      else org.clearOrg();
      /* The pages leave the screen first: a mounted page would read its data again right after the purge. */
      flushSync(() => setIsEnding(true));
      purgeSession(queryClient);
      /* This tab only: every demo visitor shares one account, and a wider sign-out would end the others' sessions. */
      await signOut("local");
      /* After a demo the login page says that the demo ended and offers it again; "signed out" or `next` would mislead. */
      goTo(isDemo ? PATHS.login : withQuery(PATHS.login, { reason, next: reason === "timeout" ? href : null }), { replace: true });
    },
    [email, href, org, queryClient],
  );
  const idle = useIdleTimeout({ isEnabled: status === "signedIn" && currentAal === "aal2", onTimeout: () => void end("timeout") });
  const failed = (
    <div className="pc-centered">
      <Notice tone="error" icon="offline" action={<button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={() => void org.reload().catch(() => [])}>{t("common.retry")}</button>}>
        {t("notice.membershipsFailed")}
      </Notice>
    </div>
  );

  /* Session and memberships are read before any page: a spinner (after its usual delay), not an empty window. */
  const waiting = (
    <div className="pc-centered">
      <LoadingState />
    </div>
  );

  if (isEnding && status === "signedIn") return null;
  return (
    <RequireAal2 fallback={waiting}>
      <RequireOrgRole roles={page.roles} fallback={waiting} failed={failed} forbidden={<AppShell title={title} onSignOut={() => void end("signout")}><ForbiddenPage allowed={page.roles} /></AppShell>}>
        <LiveAlertsProvider key={org.selectedOrgId}>
          <AppShell title={title} onSignOut={() => void end("signout")}>
            <OrgPage path={path} />
          </AppShell>
        </LiveAlertsProvider>
      </RequireOrgRole>
      <IdleDialog isOpen={idle.isWarning} secondsLeft={idle.secondsLeft} onKeep={idle.keepAlive} onSignOut={() => void end("signout")} />
    </RequireAal2>
  );
}
