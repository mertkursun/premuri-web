import type { TFunction } from "i18next";
import { dash, money } from "../../format";
import { estimate, type Price, type Usage } from "./model";

/** "12,00 ₺", several currencies side by side; says when an unpriced item is left out. */
export function estimateText(t: TFunction, usage: Usage, prices: readonly Price[]): string {
  const { sums, missing } = estimate(usage, prices);
  if (sums.length === 0) return missing.length > 0 ? t("costs.noPrice") : dash;
  const text = sums.map((sum) => money(sum.amount, sum.currency)).join(" + ");
  return missing.length > 0 ? t("costs.partial", { amount: text }) : text;
}
