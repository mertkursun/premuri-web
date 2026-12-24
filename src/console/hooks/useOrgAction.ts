import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { OrgError } from "../services/errors";
import type { OrgResult } from "../services/orgSession";

/** One write at a time: pending flag, mapped error, and a refresh of the given keys after success. */
export function useOrgAction() {
  const client = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<OrgError | null>(null);
  const run = useCallback(
    async <T,>(action: () => Promise<OrgResult<T>>, refresh: readonly (readonly unknown[])[] = []): Promise<OrgResult<T>> => {
      setIsPending(true);
      setError(null);
      const result = await action();
      setIsPending(false);
      if (result.ok) refresh.forEach((queryKey) => void client.invalidateQueries({ queryKey }));
      else setError(result.error);
      return result;
    },
    [client],
  );
  const reset = useCallback(() => setError(null), []);
  return { run, isPending, error, reset };
}
