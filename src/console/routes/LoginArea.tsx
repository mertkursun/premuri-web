import type { ReactNode } from "react";
import { useAuth } from "../auth/authContext";
import { RequireAal2 } from "../auth/RequireAal2";
import { AuthLayout } from "../components/auth/AuthLayout";
import { BackupCodesStep } from "./login/BackupCodesStep";
import { ConfidentialityStep } from "./login/ConfidentialityStep";
import { ForgotStep } from "./login/ForgotStep";
import { InviteStep } from "./login/InviteStep";
import { LoginStep } from "./login/LoginStep";
import { MfaSetupStep } from "./login/MfaSetupStep";
import { MfaStep } from "./login/MfaStep";
import { OrgStep } from "./login/OrgStep";
import { ResetStep } from "./login/ResetStep";
import { PATHS } from "./paths";
import { Redirect } from "./Redirect";

/** Steps in flow order; the index decides the slide direction. */
const STEPS: readonly { path: string; render: () => ReactNode; gate: "public" | "session" | "aal2" }[] = [
  { path: PATHS.login, render: () => <LoginStep />, gate: "public" },
  { path: PATHS.forgot, render: () => <ForgotStep />, gate: "public" },
  { path: PATHS.reset, render: () => <ResetStep />, gate: "public" },
  { path: PATHS.mfa, render: () => <MfaStep />, gate: "session" },
  { path: PATHS.mfaSetup, render: () => <MfaSetupStep />, gate: "session" },
  { path: PATHS.backupCodes, render: () => <BackupCodesStep />, gate: "aal2" },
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
