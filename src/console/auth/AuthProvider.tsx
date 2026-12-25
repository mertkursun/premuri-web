import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ConsoleConfigError, getSupabase } from "../services/supabase";
import { AuthContext, SIGNED_OUT, type Aal, type AuthState } from "./authContext";
import { purgeSession } from "./purge";
import { useDemoExpiry } from "./useDemoExpiry";

interface Snapshot {
  status: AuthState["status"];
  session: Session | null;
  currentAal: Aal | null;
  nextAal: Aal | null;
}

function hasConfig(): boolean {
  try {
    getSupabase();
    return true;
  } catch {
    return false;
  }
}

const toAal = (value: string | null | undefined): Aal | null => (value === "aal1" || value === "aal2" ? value : null);

async function readSnapshot(session: Session | null): Promise<Snapshot> {
  if (!session) return { status: "signedOut", session: null, currentAal: null, nextAal: null };
  const { data } = await getSupabase().auth.mfa.getAuthenticatorAssuranceLevel();
  return { status: "signedIn", session, currentAal: toAal(data?.currentLevel), nextAal: toAal(data?.nextLevel) };
}

/** Holds the Supabase session of the tab and its assurance level for the whole console; purges the data of a session that ended. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot>(() => ({ status: hasConfig() ? "loading" : "config", session: null, currentAal: null, nextAal: null }));
  const [isRecovery, setIsRecovery] = useState(false);
  const queryClient = useQueryClient();
  /* `undefined` until the first session is known; there is nothing to forget before that. */
  const knownUser = useRef<string | null | undefined>(undefined);

  const noteUser = useCallback((session: Session | null) => {
    const userId = session?.user.id ?? null;
    if (knownUser.current !== undefined && knownUser.current !== userId) purgeSession(queryClient);
    knownUser.current = userId;
  }, [queryClient]);

  const apply = useCallback(async (session: Session | null) => {
    try {
      setSnapshot(await readSnapshot(session));
    } catch {
      setSnapshot({ status: session ? "signedIn" : "signedOut", session, currentAal: null, nextAal: null });
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { data } = await getSupabase().auth.getSession();
      noteUser(data.session);
      await apply(data.session);
    } catch (error: unknown) {
      setSnapshot({ status: error instanceof ConsoleConfigError ? "config" : "signedOut", session: null, currentAal: null, nextAal: null });
    }
  }, [apply, noteUser]);

  useEffect(() => {
    if (!hasConfig()) return undefined;
    const client = getSupabase();
    /* The first callback is INITIAL_SESSION (the stored session or null), so no separate getSession() is needed. */
    const { data } = client.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      /* At once, not with the snapshot below: nothing of the old session may be read in between. */
      if (event === "SIGNED_OUT") purgeSession(queryClient);
      noteUser(session);
      if (event === "PASSWORD_RECOVERY") setIsRecovery(true);
      if (event === "SIGNED_OUT") setIsRecovery(false);
      /* Supabase forbids awaiting its own calls inside this callback (it would deadlock the auth lock). */
      window.setTimeout(() => void apply(session), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [apply, noteUser, queryClient]);

  useDemoExpiry(snapshot.session);

  const value = useMemo<AuthState>(
    () => ({
      ...SIGNED_OUT,
      ...snapshot,
      userId: snapshot.session?.user.id ?? null,
      email: snapshot.session?.user.email ?? null,
      isRecovery,
      refresh,
    }),
    [snapshot, isRecovery, refresh],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}
