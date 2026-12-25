import { useTranslation } from "react-i18next";
import { passesQuietHours } from "../../lib/notifyModel";
import type { NotifyRule } from "../../types/notify";

/** The words of a rule: who, when and how, the same in the cell, in its accessible name and in a problem line. */
export function useRuleText() {
  const { t } = useTranslation("console");
  const targets = (rule: NotifyRule): string => rule.targets.map((target) => t(`notify.target.${target}`)).join(" + ");
  const when = (rule: NotifyRule): string =>
    rule.mode === "daily" ? t("notify.when.daily", { time: rule.dailyAt ?? "" }) : rule.afterMinutes === 0 ? t("notify.when.now") : t("notify.when.after", { count: rule.afterMinutes });
  const how = (rule: NotifyRule): string => [when(rule), t(`notify.channel.${rule.channel}`), ...(passesQuietHours(rule) ? [t("notify.quietToo")] : [])].join(" · ");
  return { targets, when, how };
}
