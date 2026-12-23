import { createContext, useContext } from "react";
import type { OrgError } from "../services/errors";
import type { OrgMembership } from "../types/org";

export interface OrgState {
  /** `idle` until a session exists; `error` keeps the last error for the retry view. */
  status: "idle" | "loading" | "ready" | "error";
  memberships: OrgMembership[];
  error: OrgError | null;
  /** The organization chosen in this tab (sessionStorage), if it is still one of the memberships. */
  selected: OrgMembership | null;
  /** The raw id chosen in this tab, also while memberships are still loading. */
  selectedOrgId: string | null;
  lastUsedOrgId: string | null;
  selectOrg: (orgId: string) => void;
  clearOrg: () => void;
  reload: () => Promise<OrgMembership[]>;
}

export const EMPTY_ORG_STATE: OrgState = {
  status: "idle",
  memberships: [],
  error: null,
  selected: null,
  selectedOrgId: null,
  lastUsedOrgId: null,
  selectOrg: () => undefined,
  clearOrg: () => undefined,
  reload: async () => [],
};

export const OrgContext = createContext<OrgState>(EMPTY_ORG_STATE);

export const useOrg = (): OrgState => useContext(OrgContext);

/** React Query key of the membership list; aal is part of it because RLS answers differently before and after MFA. */
export const membershipsKey = (userId: string | null, aal: string | null) => ["pc", "memberships", userId, aal] as const;
