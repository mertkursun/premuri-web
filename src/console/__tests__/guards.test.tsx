import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AuthContext, SIGNED_OUT, type AuthState } from "../auth/authContext";
import { EMPTY_ORG_STATE, OrgContext, type OrgState } from "../auth/orgContext";
import { RequireAal2 } from "../auth/RequireAal2";
import { RequireOrgRole } from "../auth/RequireOrgRole";
import { useConsoleLocation } from "../routes/location";
import { isLoginPath, PATHS } from "../routes/paths";
import type { ConsoleRole } from "../types/org";
import { membership } from "./fixtures";

const signedIn = (over: Partial<AuthState>): AuthState => ({ ...SIGNED_OUT, status: "signedIn", userId: "u1", ...over });
const readyOrg = (over: Partial<OrgState>): OrgState => ({ ...EMPTY_ORG_STATE, status: "ready", ...over });

/** Like ConsoleRoot: once a guard has redirected into the login area, the guarded page is no longer rendered. */
function Area({ children }: { children: ReactNode }) {
  const { path } = useConsoleLocation();
  return isLoginPath(path) ? null : children;
}

function renderAt(path: string, auth: AuthState, org: OrgState, node: ReactNode) {
  window.history.replaceState({}, "", path);
  return render(
    <AuthContext value={auth}>
      <OrgContext value={org}>
        <Area>{node}</Area>
      </OrgContext>
    </AuthContext>,
  );
}

const nextOf = () => new URLSearchParams(window.location.search).get("next");

beforeEach(() => window.history.replaceState({}, "", "/"));
afterEach(cleanup);

describe("RequireAal2", () => {
  const page = <RequireAal2>secret page</RequireAal2>;

  it("sends a signed-out visitor to the login with next", () => {
    renderAt("/console/staff", { ...SIGNED_OUT, status: "signedOut" }, EMPTY_ORG_STATE, page);
    expect(window.location.pathname).toBe("/console/login");
    expect(nextOf()).toBe("/console/staff");
  });

  it("asks for the code at aal1 when a factor exists, else for enrolment", () => {
    renderAt("/console/visits", signedIn({ currentAal: "aal1", nextAal: "aal2" }), EMPTY_ORG_STATE, page);
    expect(window.location.pathname).toBe("/console/login/mfa");
    cleanup();
    renderAt("/console/visits", signedIn({ currentAal: "aal1", nextAal: "aal1" }), EMPTY_ORG_STATE, page);
    expect(window.location.pathname).toBe(PATHS.mfaSetup);
  });

  it("renders the page at aal2", () => {
    renderAt("/console", signedIn({ currentAal: "aal2", nextAal: "aal2" }), EMPTY_ORG_STATE, page);
    expect(screen.getByText("secret page")).toBeTruthy();
  });
});

describe("RequireOrgRole", () => {
  const guard = (roles: readonly ConsoleRole[]) => (
    <RequireOrgRole roles={roles} forbidden={<p>forbidden</p>}>
      allowed
    </RequireOrgRole>
  );
  const auth = signedIn({ currentAal: "aal2", nextAal: "aal2" });

  it("blocks a coordinator from the staff page", () => {
    renderAt("/console/staff", auth, readyOrg({ selected: membership({ role: "coordinator" }) }), guard(["owner", "manager"]));
    expect(screen.getByText("forbidden")).toBeTruthy();
  });

  it("blocks a manager from billing and lets the owner in", () => {
    renderAt("/console/billing", auth, readyOrg({ selected: membership({ role: "manager" }) }), guard(["owner"]));
    expect(screen.getByText("forbidden")).toBeTruthy();
    cleanup();
    renderAt("/console/billing", auth, readyOrg({ selected: membership({ role: "owner" }) }), guard(["owner"]));
    expect(screen.getByText("allowed")).toBeTruthy();
  });

  it("asks for an organization, then for the pledge", () => {
    renderAt("/console/alerts", auth, readyOrg({ selected: null }), guard(["owner"]));
    expect(window.location.pathname).toBe("/console/login/org");
    cleanup();
    renderAt("/console/alerts", auth, readyOrg({ selected: membership({ confidentialityAckAt: null }) }), guard(["owner"]));
    expect(window.location.pathname).toBe("/console/login/confidentiality");
    expect(nextOf()).toBe("/console/alerts");
  });
});
