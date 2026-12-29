import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/authContext";
import { AuthLayout } from "../components/auth/AuthLayout";
import { StepHeader } from "../components/auth/StepHeader";
import { Button } from "../components/ui/Button";
import { Notice } from "../components/ui/Notice";
import { usePageMeta } from "../hooks/usePageMeta";
import { installDemoSession, noteDemoOpened, requestDemoTokenPatiently, type DemoEntryFailure } from "../services/demoEntry";
import { goTo } from "./location";
import { DEMO_ENTRY_PATH, enterpriseHref, PATHS } from "./paths";
import { ConsoleLink } from "./Redirect";
import { siteHref } from "./host";

type Failure = Exclude<DemoEntryFailure, "busy">;
type Phase = { kind: "loading" } | { kind: "signedIn" } | { kind: "failed"; failure: Failure };
/** What the tab held when the page arrived: decided once, so the page's own sign-in is not mistaken for an open session. */
type Arrival = "unknown" | "occupied" | "free";

const MESSAGE_KEYS: Readonly<Record<Failure, string>> = {
  disabled: "demoEntry.disabled",
  tooMany: "demoEntry.tooMany",
  unavailable: "demoEntry.unavailable",
};

/**
 * `/console/demo` (DESIGN-DEMO-ENTRY §6), outside every guard: asks once for a demo session and opens the console with it.
 * A session that is already open in this tab is never touched.
 */
export function DemoEntryPage() {
  const { t, i18n } = useTranslation("console");
  const { status, refresh } = useAuth();
  const headingRef = usePageMeta(t("demoEntry.title"));
  const [arrival, setArrival] = useState<Arrival>("unknown");
  const [answer, setAnswer] = useState<Phase>({ kind: "loading" });
  const hasAsked = useRef(false);
  const isMounted = useRef(true);
  if (arrival === "unknown" && status !== "loading") setArrival(status === "signedIn" ? "occupied" : "free");
  const phase: Phase = arrival === "occupied" ? { kind: "signedIn" } : answer;

  const open = useCallback(async (): Promise<void> => {
    const token = await requestDemoTokenPatiently(() => isMounted.current);
    if (!isMounted.current) return;
    /* Busy twice in a row reads as "cannot be opened right now": the visitor decides about a third try. */
    if (!token.ok) return setAnswer({ kind: "failed", failure: token.failure === "busy" ? "unavailable" : token.failure });
    const installed = await installDemoSession(token.accessToken);
    if (!isMounted.current) return;
    if (installed === "occupied") return setAnswer({ kind: "signedIn" });
    if (installed === "failed") return setAnswer({ kind: "failed", failure: "unavailable" });
    /* The guards of the console read the provider's state: it must know the session before the address changes. */
    await refresh();
    noteDemoOpened();
    goTo(PATHS.home, { replace: true });
  }, [refresh]);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (arrival !== "free" || hasAsked.current) return;
    hasAsked.current = true;
    void open();
  }, [arrival, open]);

  const retry = () => {
    setAnswer({ kind: "loading" });
    void open();
  };

  const back = (
    <a className="pc-link" href={siteHref(enterpriseHref(i18n.language))}>
      {t("demoEntry.back")}
    </a>
  );

  return (
    <AuthLayout stepKey={DEMO_ENTRY_PATH} stepIndex={0}>
      <div className="pc-step" aria-busy={phase.kind === "loading"}>
        <StepHeader title={t("demoEntry.title")} lead={t("demoEntry.lead")} headingRef={headingRef} />
        {phase.kind === "loading" ? <p className="pc-caption" role="status">{t("demoEntry.loading")}</p> : null}
        {phase.kind === "signedIn" ? (
          <>
            <Notice tone="info">{t("demoEntry.signedIn")}</Notice>
            <div className="pc-step__links">
              <ConsoleLink className="pc-link pc-link--strong" to={PATHS.home}>{t("demoEntry.toConsole")}</ConsoleLink>
            </div>
          </>
        ) : null}
        {phase.kind === "failed" ? (
          <>
            <Notice tone={phase.failure === "disabled" ? "lock" : "error"}>{t(MESSAGE_KEYS[phase.failure])}</Notice>
            <div className="pc-step__links">
              {phase.failure === "disabled" ? null : <Button variant="outline" onClick={retry}>{t("demoEntry.retry")}</Button>}
              {back}
            </div>
          </>
        ) : null}
      </div>
    </AuthLayout>
  );
}
