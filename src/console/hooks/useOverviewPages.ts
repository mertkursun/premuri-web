import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchOverviewPage, fetchOverviewWindow, joinPages, type OverviewPage, type OverviewQuery } from "../services/overview";
import { keys } from "./queryKeys";
import { REFRESH_MS } from "./useOrgAlertsRealtime";

type MoreState = { status: "idle" } | { status: "pending" } | { status: "failed"; error: OrgError } | { status: "restarted" };
const IDLE: MoreState = { status: "idle" };

/**
 * The panel's rows, page by page. The first read and every refresh (every 60 s and with every alert, as before) read
 * the loaded rows again in one request up to 500 rows, so a refresh writes no more audit rows than the unpaged list
 * did; a further page is read only when the user asks for it.
 */
export function useOverviewPages(orgId: string, query: OverviewQuery, isEnabled: boolean) {
  const client = useQueryClient();
  const { teamId, area, status, search } = query;
  const queryKey = useMemo(() => keys.overviewPages(orgId, teamId, area, status, search), [orgId, teamId, area, status, search]);
  const read = useQuery<OverviewPage, OrgError>({
    queryKey,
    queryFn: () => orThrow(fetchOverviewWindow(orgId, { teamId, area, status, search }, client.getQueryData<OverviewPage>(queryKey)?.rows.length ?? 0)),
    refetchInterval: REFRESH_MS,
    enabled: isEnabled,
  });
  /* The state of "load more" belongs to one filtered list: another filter starts clean. */
  const [more, setMore] = useState<{ key: readonly unknown[]; state: MoreState }>({ key: queryKey, state: IDLE });
  const moreState = more.key === queryKey ? more.state : IDLE;
  const cursor = read.data?.nextCursor ?? null;

  const loadMore = useCallback(async () => {
    if (cursor === null || moreState.status === "pending") return;
    setMore({ key: queryKey, state: { status: "pending" } });
    const result = await fetchOverviewPage(orgId, { teamId, area, status, search }, cursor);
    if (result.ok) {
      /* A refresh that is still on its way would put the shorter list back. */
      await client.cancelQueries({ queryKey });
      client.setQueryData<OverviewPage>(queryKey, (old) => (old ? { rows: joinPages(old.rows, result.data.rows), nextCursor: result.data.nextCursor } : old));
      return setMore({ key: queryKey, state: IDLE });
    }
    if (result.error.code !== "INVALID_INPUT") return setMore({ key: queryKey, state: { status: "failed", error: result.error } });
    /* The server no longer takes this cursor: the list starts again from its first page. */
    setMore({ key: queryKey, state: { status: "restarted" } });
    await client.resetQueries({ queryKey });
  }, [area, client, cursor, moreState.status, orgId, queryKey, search, status, teamId]);

  return {
    data: read.data,
    error: read.error,
    dataUpdatedAt: read.dataUpdatedAt,
    refetch: read.refetch,
    hasMore: cursor !== null,
    isLoadingMore: moreState.status === "pending",
    moreError: moreState.status === "failed" ? moreState.error : null,
    wasRestarted: moreState.status === "restarted",
    loadMore,
  };
}
