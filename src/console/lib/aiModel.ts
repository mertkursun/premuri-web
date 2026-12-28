import type { TFunction } from "i18next";

/** "Renews on 1 January": the allowance always starts again on the first of a month. */
export function renewsText(t: TFunction<"consoleAi", undefined>, resetsOn: string | null): string {
  const month = Number(resetsOn?.split("-")[1]);
  return Number.isInteger(month) && month >= 1 && month <= 12 ? t(`renews.m${month}`) : "";
}
