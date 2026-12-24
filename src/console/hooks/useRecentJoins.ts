import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchRecentJoins } from "../services/staffStep";
import type { RecentJoin } from "../types/step";
import { keys } from "./queryKeys";

/** Asked anew for every approval. When the server says that nothing is pending any more, the waiting list is refreshed too. */
export function useRecentJoins(orgId: string, memberId: string) {
  const client = useQueryClient();
  const joins = useQuery<RecentJoin[], OrgError>({ queryKey: keys.recentJoins(orgId, memberId), queryFn: () => orThrow(fetchRecentJoins(memberId)), staleTime: 0, gcTime: 0, retry: false });
  const isOver = joins.error?.code === "ORG_STEP_NOT_PENDING";
  useEffect(() => {
    if (isOver) void client.invalidateQueries({ queryKey: keys.steps(orgId) });
  }, [client, isOver, orgId]);
  return { joins, isOver };
}
