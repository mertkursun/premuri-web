import { useRef, useState } from "react";
import { fetchMetric, type Metric, type MetricRequest, type MetricResult } from "../services/consoleAssist";
import type { OrgKind } from "../lib/assist/questions";
import { useOrgScope } from "./useOrgScope";

export interface Counted {
  metric: Metric;
  /** One kind out of the breakdown (SOS, falls). */
  code?: string;
  kind: OrgKind;
  request: MetricRequest;
  scopeName: string;
  periodLabel: string | null;
}

/** A prepared question: SQL only, no model and nothing of the allowance. The next answer replaces the last. */
export function useMetricAnswer() {
  const { orgId } = useOrgScope();
  const [asked, setAsked] = useState<Counted | null>(null);
  const [result, setResult] = useState<MetricResult | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [isCounting, setIsCounting] = useState(false);
  const latest = useRef(0);
  const count = async (next: Counted) => {
    const mine = (latest.current += 1);
    setAsked(next);
    setResult(null);
    setHasFailed(false);
    setIsCounting(true);
    try {
      const answer = await fetchMetric(orgId, next.request);
      if (mine === latest.current) setResult(answer);
    } catch {
      if (mine === latest.current) setHasFailed(true);
    }
    if (mine === latest.current) setIsCounting(false);
  };
  return {
    asked, result, hasFailed, isCounting,
    count: (next: Counted) => void count(next),
    retry: () => {
      if (asked) void count(asked);
    },
    reset: () => {
      latest.current += 1;
      setAsked(null);
      setResult(null);
      setHasFailed(false);
      setIsCounting(false);
    },
  };
}
