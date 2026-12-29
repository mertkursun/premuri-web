/** AP32: the shapes and the few sums of the system screen. */
export type JobState = "ok" | "late" | "failed" | "disabled" | "unknown";

export interface Job {
  name: string;
  schedule: string;
  state: JobState;
  lastStartedAt: string | null;
  lastSuccessAt: string | null;
  failures24h: number;
}

type Counts = Record<string, number>;

export interface SystemHealth {
  takenAt: string | null;
  isStale: boolean;
  jobs: Job[] | null;
  http: { total: number; failed: number } | null;
  push: { sos: Counts; nudges: Counts } | null;
  flags: Record<string, string | null>;
}

export const STATE_TAG: Record<JobState, string> = {
  ok: "pc-tag pc-tag--success",
  late: "pc-tag pc-tag--danger",
  failed: "pc-tag pc-tag--danger",
  disabled: "pc-tag pc-tag--warning",
  unknown: "pc-tag",
};

/** Late or failed jobs, plus one when the snapshot itself is missing or old. */
export const problemCount = (health: Pick<SystemHealth, "isStale" | "jobs">): number =>
  (health.jobs ?? []).filter((job) => job.state === "late" || job.state === "failed").length + (health.isStale ? 1 : 0);

/** Share of delivery attempts that got through; skipped ones were never attempted. */
export function deliveryRate(counts: Counts): number | null {
  const sent = (counts.accepted ?? 0) + (counts.delivered ?? 0);
  const tried = sent + (counts.failed ?? 0) + (counts.undelivered ?? 0);
  return tried === 0 ? null : sent / tried;
}
