import type { Session } from "@supabase/supabase-js";
import { useEffect } from "react";
import { signOut } from "../services/auth";
import { DEMO_NO_REFRESH } from "../services/demoEntry";

/** `setTimeout` takes at most a 32-bit delay; a longer wait is simply taken in steps. */
const MAX_TIMER_MS = 2_147_000_000;

/**
 * Ends a demo session in this tab at the moment its access token runs out (DESIGN-DEMO-ENTRY §2 step 4). Such a session
 * holds no refresh token that could be exchanged, so it cannot go on; the client alone notices only up to a minute and a
 * half later, and until then every request would go out without the session. The sign-out is local: every visitor shares
 * the account. A session with a real refresh token is never touched.
 */
export function useDemoExpiry(session: Session | null): void {
  const expiresAt = session?.refresh_token === DEMO_NO_REFRESH ? (session.expires_at ?? null) : null;
  useEffect(() => {
    if (expiresAt === null) return undefined;
    let timer = 0;
    const check = () => {
      const left = expiresAt * 1000 - Date.now();
      if (left <= 0) void signOut("local");
      else timer = window.setTimeout(check, Math.min(left, MAX_TIMER_MS));
    };
    check();
    return () => window.clearTimeout(timer);
  }, [expiresAt]);
}
