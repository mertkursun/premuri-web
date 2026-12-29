import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { navigate } from "../router";
import type { AdminCall, AdminRequest } from "./call";

export function useAdminQuery<T>(call: AdminCall, action: string, input?: Record<string, unknown>) {
  return useQuery({ queryKey: [action, input ?? null], queryFn: () => call<T>({ action, input }) });
}

/** A change; every list is read again afterwards, since one change shows up on several pages. */
export function useAdminAction<T = unknown>(call: AdminCall) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: AdminRequest) => call<T>(request),
    onSettled: () => client.invalidateQueries(),
  });
}

/**
 * A deletion: the page of what is gone is left, and every list is read again when it is next opened. Reading at
 * once would ask for the deleted record too, since its page is still on screen at that moment.
 */
export function useAdminRemoval(call: AdminCall, next: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: AdminRequest) => call(request),
    onSuccess: () => {
      navigate(next);
      return client.invalidateQueries({ refetchType: "none" });
    },
  });
}
