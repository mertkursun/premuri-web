/** AP33: estimates are count x typed unit price. Nothing here is an invoice. */
export const ITEMS = ["sms", "call", "ai_request", "email"] as const;
export type Item = (typeof ITEMS)[number];
export const CURRENCIES = ["TRY", "USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface Price {
  item: Item;
  unitPrice: number | null;
  currency: Currency;
  monthlyThreshold: number | null;
}

/** null: not counted (no source, or no nightly total yet). */
export type Usage = Partial<Record<Item, number | null>>;

export interface CostReport {
  month: string;
  coveredDays: number;
  detailComplete: boolean;
  totals: Usage;
  days: { day: string; sms: number; calls: number }[];
  prices: Price[];
  orgs: (Usage & { orgId: string; name: string })[];
  accounts: (Usage & { userId: string })[];
}

export interface Estimate {
  sums: { currency: Currency; amount: number }[];
  /** Items with usage but no price: they are not in the sums. */
  missing: Item[];
}

export const priceOf = (prices: readonly Price[], item: Item): Price | undefined => prices.find((price) => price.item === item);

export function estimate(usage: Usage, prices: readonly Price[]): Estimate {
  const used = ITEMS.filter((item) => (usage[item] ?? 0) > 0);
  const priced = used.flatMap((item) => {
    const price = priceOf(prices, item);
    return price && price.unitPrice !== null ? [{ currency: price.currency, amount: price.unitPrice * (usage[item] ?? 0) }] : [];
  });
  return {
    sums: CURRENCIES.flatMap((currency) => {
      const mine = priced.filter((line) => line.currency === currency);
      return mine.length === 0 ? [] : [{ currency, amount: mine.reduce((total, line) => total + line.amount, 0) }];
    }),
    missing: used.filter((item) => (priceOf(prices, item)?.unitPrice ?? null) === null),
  };
}

export const isOverThreshold = (count: number | null | undefined, price: Price | undefined): boolean =>
  typeof count === "number" && typeof price?.monthlyThreshold === "number" && count > price.monthlyThreshold;

/** A typed unit price ("0,0125"): up to six decimals; null when it is not one. */
export function parseUnitPrice(value: string): number | null {
  const normal = value.trim().replace(",", ".");
  return /^\d{1,5}(\.\d{1,6})?$/.test(normal) ? Number(normal) : null;
}
