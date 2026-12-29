import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "../auth/authContext";
import { useOrg } from "../auth/orgContext";
import { RequireAal2 } from "../auth/RequireAal2";
import { AuthLayout } from "../components/auth/AuthLayout";
import { BackupCodesStep } from "./login/BackupCodesStep";
import { ConfidentialityStep } from "./login/ConfidentialityStep";
import { DemoEndedStep } from "./login/DemoEndedStep";
import { ForgotStep } from "./login/ForgotStep";
import { InviteStep } from "./login/InviteStep";
import { JoinStep } from "./login/JoinStep";
import { LoginStep } from "./login/LoginStep";
import { MfaSetupStep } from "./login/MfaSetupStep";
import { MfaStep } from "./login/MfaStep";
import { OrgStep } from "./login/OrgStep";
import { ResetStep } from "./login/ResetStep";
import { forgetDemoOpened, wasDemoOpened } from "../services/demoEntry";
import { PATHS } from "./paths";
import { Redirect } from "./Redirect";

/**
 * The login form, or "the demo session has ended" when a demo was open in this tab and no session is left (the token ran
 * out, the visitor signed out or sat idle). The note is read once and forgotten as soon as it is shown.
 */
function LoginEntry() {
  const { status } = useAuth();
  const [wasDemo] = useState(wasDemoOpened);
  const [wantsForm, setWantsForm] = useState(false);
  const isEnded = wasDemo && status === "signedOut" && !wantsForm;
  useEffect(() => {
    if (isEnded) forgetDemoOpened();
  }, [isEnded]);
  if (wasDemo && status === "loading") return null;
  return isEnded ? <DemoEndedStep onSignIn={() => setWantsForm(true)} /> : <LoginStep />;
}

/**
 * The account steps (new password, second-step set-up, backup codes) change the account itself. Every demo visitor shares
 * one account, so a session that belongs to a demo organisation (as the server lists it) is sent back to the console.
 */
function AccountStep({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const org = useOrg();
  if (status === "signedIn" && org.status === "loading") return null;
  if (status === "signedIn" && org.memberships.some((membership) => membership.isDemo)) return <Redirect to={PATHS.home} />;
  return children;
}

/** Steps in flow order; the index decides the slide direction. */
const STEPS: readonly { path: string; render: () => ReactNode; gate: "public" | "session" | "aal2" }[] = [
  { path: PATHS.login, render: () => <LoginEntry />, gate: "public" },
  { path: PATHS.join, render: () => <JoinStep />, gate: "public" },
  { path: PATHS.forgot, render: () => <ForgotStep />, gate: "public" },
  { path: PATHS.reset, render: () => <AccountStep><ResetStep /></AccountStep>, gate: "public" },
  { path: PATHS.mfa, render: () => <MfaStep />, gate: "session" },
  { path: PATHS.mfaSetup, render: () => <AccountStep><MfaSetupStep /></AccountStep>, gate: "session" },
  { path: PATHS.backupCodes, render: () => <AccountStep><BackupCodesStep /></AccountStep>, gate: "aal2" },
  { path: PATHS.org, render: () => <OrgStep />, gate: "aal2" },
  { path: PATHS.invite, render: () => <InviteStep />, gate: "aal2" },
  { path: PATHS.confidentiality, render: () => <ConfidentialityStep />, gate: "aal2" },
];

function Gate({ gate, children }: { gate: "public" | "session" | "aal2"; children: ReactNode }) {
  const { status } = useAuth();
  if (gate === "public") return children;
  if (gate === "aal2") return <RequireAal2>{children}</RequireAal2>;
  if (status === "loading") return null;
  return status === "signedIn" ? children : <Redirect to={PATHS.login} />;
}

/** Every `/console/login…` address, inside one AuthLayout so the night door is drawn once. */
export function LoginArea({ path }: { path: string }) {
  const index = STEPS.findIndex((step) => step.path === path);
  if (index === -1) return <Redirect to={PATHS.login} />;
  const step = STEPS[index];
  return (
    <AuthLayout stepKey={step.path} stepIndex={index}>
      <Gate gate={step.gate}>{step.render()}</Gate>
    </AuthLayout>
  );
}
