import type { Session } from "@supabase/supabase-js";
import { createContext, useContext } from "react";

export type AuthStatus = "loading" | "signedOut" | "signedIn" | "config";
export type Aal = "aal1" | "aal2";

export interface AuthState {
  status: AuthStatus;
  session: Session | null;
  userId: string | null;
  email: string | null;
  /** Assurance level of the current session. */
  currentAal: Aal | null;
  /** The level the account can reach: aal2 when it has a verified MFA factor. */
  nextAal: Aal | null;
  /** True after a password recovery link signed the tab in (DESIGN-CONSOLE §8.1 F3). */
  isRecovery: boolean;
  /** Re-reads session and assurance level (after MFA verification). */
  refresh: () => Promise<void>;
}

export const SIGNED_OUT: AuthState = {
  status: "loading",
  session: null,
  userId: null,
  email: null,
  currentAal: null,
  nextAal: null,
  isRecovery: false,
  refresh: async () => undefined,
};

export const AuthContext = createContext<AuthState>(SIGNED_OUT);

export const useAuth = (): AuthState => useContext(AuthContext);
