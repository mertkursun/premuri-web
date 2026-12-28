import { useCallback, useEffect, useState } from "react";
import { readAssurance, signOut } from "../services/auth";
import { AdminApiError, sendAdmin } from "../services/call";
import { AdminConfigError, adminEnv } from "../services/supabase";

export interface Admin {
  email: string;
  role: "owner" | "support";
}

export type LeaveNotice = "idle" | "expired" | null;

/** Nothing of the panel is drawn outside `ready`, and `ready` needs aal2 plus the server's yes. */
export type Gate =
  | { step: "loading" }
  | { step: "config" }
  | { step: "email"; notice: LeaveNotice }
  | { step: "totp" }
  | { step: "closed" }
  | { step: "denied" }
  | { step: "error"; kind: "network" | "generic" }
  | { step: "ready"; admin: Admin };

export async function readGate(): Promise<Gate> {
  try {
    adminEnv();
  } catch (error: unknown) {
    if (error instanceof AdminConfigError) return { step: "config" };
    throw error;
  }
  const assurance = await readAssurance();
  if (!assurance.ok) return { step: "error", kind: assurance.error === "network" ? "network" : "generic" };
  if (assurance.data === "none") return { step: "email", notice: null };
  if (assurance.data === "aal1") return { step: "totp" };
  try {
    return { step: "ready", admin: (await sendAdmin({ action: "session.me" })) as Admin };
  } catch (error: unknown) {
    const code = error instanceof AdminApiError ? error.code : "INTERNAL";
    if (code === "DISABLED") return { step: "closed" };
    if (code === "NOT_ADMIN") return { step: "denied" };
    if (code === "MFA_REQUIRED") return { step: "totp" };
    if (code === "UNAUTHORIZED" || code === "SESSION_EXPIRED") {
      await signOut();
      return { step: "email", notice: "expired" };
    }
    return { step: "error", kind: code === "NETWORK" ? "network" : "generic" };
  }
}

export function useGate() {
  const [gate, setGate] = useState<Gate>({ step: "loading" });
  const refresh = useCallback(() => {
    void readGate().then(setGate);
  }, []);
  useEffect(refresh, [refresh]);
  const leave = useCallback((notice: LeaveNotice) => {
    void signOut().then(() => setGate({ step: "email", notice }));
  }, []);
  return { gate, refresh, leave };
}
