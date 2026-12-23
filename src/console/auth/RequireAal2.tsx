import type { ReactNode } from "react";
import { PATHS, withQuery } from "../routes/paths";
import { useConsoleLocation } from "../routes/location";
import { Redirect } from "../routes/Redirect";
import { useAuth } from "./authContext";

/**
 * Opens its children only for an aal2 session (PRD §8: MFA required for every console page). An aal1 session goes to
 * the code step, or to the enrolment step when the account has no verified factor yet; no session goes to login.
 * The server enforces the same with `is_console_session()`; this only keeps aal1 sessions off the pages.
 */
export function RequireAal2({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const { status, currentAal, nextAal } = useAuth();
  const { href } = useConsoleLocation();
  if (status === "loading") return fallback;
  if (status !== "signedIn") return <Redirect to={withQuery(PATHS.login, { next: href })} />;
  if (currentAal === "aal2") return children;
  const step = nextAal === "aal2" ? PATHS.mfa : PATHS.mfaSetup;
  return <Redirect to={withQuery(step, { next: href })} />;
}
