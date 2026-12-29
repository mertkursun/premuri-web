import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchFactors, signOut } from "../services/auth";
import type { AuthFailure } from "../services/authErrors";
import { pendingJoin } from "../services/joinInvite";
import { fetchMyMemberships } from "../services/orgSession";
import { goTo, useConsoleLocation } from "../routes/location";
import { PATHS, safeNext, withQuery } from "../routes/paths";
import type { OrgMembership } from "../types/org";
import { useAuth } from "./authContext";
import { classifyBeforeMfa, decideOrg, needsConfidentialityAck } from "./loginFlow";
import { membershipsKey, useOrg } from "./orgContext";

/** Why a login step stopped instead of moving on; each has a notice on the login page. */
export type StepStop = AuthFailure | "revoked" | "no_console_role" | "membershipsFailed";

/** Login reasons carried in `?reason=` to the first step (DESIGN-CONSOLE §8.1 G4–G7). */
export type LoginReason = "timeout" | "signout" | "revoked" | "no_console_role" | "password";

/**
 * Carries out the login flow decisions (loginFlow.ts) between the steps: password → MFA (or enrolment) → backup codes →
 * organization → confidentiality pledge → `next`.
 */
export function useLoginSteps() {
  const auth = useAuth();
  const org = useOrg();
  const queryClient = useQueryClient();
  const { query } = useConsoleLocation();
  const next = safeNext(query.get("next"));

  const leave = useCallback(async (reason: LoginReason) => {
    await signOut();
    goTo(withQuery(PATHS.login, { reason }), { replace: true });
  }, []);

  /** After a correct password (aal1). Somebody who follows an invite link may still belong to no organization. */
  const afterPassword = useCallback(
    async (userId: string): Promise<StepStop | null> => {
      const rows = pendingJoin() ? null : await fetchMyMemberships(userId);
      const verdict = rows?.ok ? classifyBeforeMfa(rows.data) : "continue";
      if (verdict !== "continue") {
        await signOut();
        return verdict === "access_revoked" ? "revoked" : "no_console_role";
      }
      const factors = await fetchFactors();
      if (!factors.ok) return factors.failure;
      await auth.refresh();
      goTo(withQuery(factors.data.totpFactorId ? PATHS.mfa : PATHS.mfaSetup, { next }));
      return null;
    },
    [auth, next],
  );

  /** Opens one organization: remember it, then the pledge or the target page. */
  const openOrg = useCallback(
    (membership: OrgMembership) => {
      org.selectOrg(membership.orgId);
      goTo(needsConfidentialityAck(membership) ? withQuery(PATHS.confidentiality, { next }) : next);
    },
    [org, next],
  );

  /** After the session reached aal2 (code step, backup codes step). */
  const enterOrg = useCallback(async (): Promise<StepStop | null> => {
    if (!auth.userId) return "unknown";
    if (pendingJoin()) {
      goTo(PATHS.join);
      return null;
    }
    const rows = await fetchMyMemberships(auth.userId);
    if (!rows.ok) return "membershipsFailed";
    queryClient.setQueryData(membershipsKey(auth.userId, "aal2"), rows.data);
    const verdict = decideOrg(rows.data, org.selectedOrgId);
    if (verdict.kind === "revoked" || verdict.kind === "no_console_role") {
      await leave(verdict.kind === "revoked" ? "revoked" : "no_console_role");
      return null;
    }
    if (verdict.kind === "open") openOrg(verdict.membership);
    else goTo(withQuery(PATHS.org, { next }));
    return null;
  }, [auth.userId, queryClient, org.selectedOrgId, leave, openOrg, next]);

  const afterAal2 = useCallback(
    async (options: { fromSetup: boolean }): Promise<StepStop | null> => {
      await auth.refresh();
      if (options.fromSetup) {
        goTo(withQuery(PATHS.backupCodes, { next }));
        return null;
      }
      return enterOrg();
    },
    [auth, enterOrg, next],
  );

  /** "Farklı hesapla giriş": ends the half-done session and goes back to the first step. */
  const switchAccount = useCallback(async (to: string = PATHS.login) => {
    org.clearOrg();
    await signOut();
    goTo(to, { replace: true });
  }, [org]);

  return { next, afterPassword, afterAal2, enterOrg, openOrg, switchAccount, leave };
}
