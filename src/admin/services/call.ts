import { adminEnv, getSupabase } from "./supabase";

export class AdminApiError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = "AdminApiError";
    this.code = code;
  }
}

export interface AdminRequest {
  action: string;
  input?: unknown;
  reason?: string;
}

type Send = (request: AdminRequest) => Promise<unknown>;

/** One POST to admin-api with the session's token. */
export const sendAdmin: Send = async (request) => {
  const { url, anonKey } = adminEnv();
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AdminApiError("UNAUTHORIZED");
  let body: { success?: boolean; data?: unknown; error?: string };
  try {
    const response = await fetch(`${url}/functions/v1/admin-api`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    body = (await response.json()) as typeof body;
  } catch {
    throw new AdminApiError("NETWORK");
  }
  if (body.success !== true) throw new AdminApiError(body.error ?? "INTERNAL");
  return body.data;
};

interface CallerDeps {
  send: Send;
  /** Opens the TOTP window; true once a fresh code was accepted. */
  askTotp: () => Promise<boolean>;
  /** The session is over (the server says so). */
  onExpired: () => void;
}

const ENDED = new Set(["UNAUTHORIZED", "SESSION_EXPIRED", "MFA_REQUIRED"]);

/** `REAUTH_REQUIRED` asks for the code and repeats the request once. */
export function createCaller({ send, askTotp, onExpired }: CallerDeps) {
  return async function call<T>(request: AdminRequest): Promise<T> {
    try {
      try {
        return (await send(request)) as T;
      } catch (error: unknown) {
        const isReauth = error instanceof AdminApiError && error.code === "REAUTH_REQUIRED";
        if (!isReauth || !(await askTotp())) throw error;
        return (await send(request)) as T;
      }
    } catch (error: unknown) {
      if (error instanceof AdminApiError && ENDED.has(error.code)) onExpired();
      throw error;
    }
  };
}

export type AdminCall = ReturnType<typeof createCaller>;
