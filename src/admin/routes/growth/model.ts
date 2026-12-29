export interface GrowthMonth {
  month: string;
  /** Null where the month has no source. */
  signups: number | null;
  trialsStarted: number | null;
  trialsConverted: number | null;
  referrals: number | null;
  cancellations: number | null;
}

export interface Growth {
  metricsSince: string | null;
  ledgerSince: string | null;
  months: GrowthMonth[];
}

/** Trials that became paid, in percent of those started that month; null without trials. */
export const conversion = (started: number | null, converted: number | null): number | null =>
  started && converted !== null ? Math.round((converted / started) * 100) : null;
