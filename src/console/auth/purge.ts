import type { QueryClient } from "@tanstack/react-query";
import { clearFlash } from "../hooks/flash";
import { keys } from "../hooks/queryKeys";
import { abortInFlight } from "../services/inFlight";

/**
 * Forgets everything the console holds about patients in memory: requests under way, cached answers and the message line
 * (it can name a patient). Runs whenever the session ends or belongs to someone else: on a shared computer the next user
 * would otherwise see data that no audit row says they read.
 */
export function purgeSession(client: QueryClient): void {
  abortInFlight();
  /* Cancelled first: a removed query that is still running would keep its promise and its observers alive. */
  void client.cancelQueries();
  client.clear();
  clearFlash();
}

/** The same for one organization the user has just left; other organizations and the membership list stay. */
export function purgeOrg(client: QueryClient, orgId: string): void {
  const filter = { queryKey: keys.org(orgId) };
  void client.cancelQueries(filter);
  client.removeQueries(filter);
  clearFlash();
}
