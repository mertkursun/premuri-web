import { useTranslation } from "react-i18next";
import type { OrgError } from "../../services/errors";
import type { UsageMonth } from "../../types/org";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { LoadingState } from "../ui/states";

interface CurrentUsageProps {
  title: string;
  /** Null = no contract covers this month; undefined = not read. */
  usage: UsageMonth | null | undefined;
  error: OrgError | null;
  isLoading: boolean;
  onRetry: () => void;
  money: (value: number, row: UsageMonth) => string;
  number: (value: number) => string;
}

/** The running month as counted so far. When the server refuses the estimate, it says so and shows no made-up amount. */
export function CurrentUsage({ title, usage, error, isLoading, onRetry, money, number }: CurrentUsageProps) {
  const { t } = useTranslation("console");
  return (
    <section className="pc-card pc-block" aria-labelledby="estimate-title">
      <h2 className="pc-subtitle" id="estimate-title">{title}</h2>
      {isLoading ? <LoadingState /> : null}
      {error ? <Notice tone="lock" icon="info" action={<Button variant="outline" size="sm" onClick={onRetry}>{t("common.retry")}</Button>}>{t("billing.noEstimate")}</Notice> : null}
      {usage === null ? <p>{t("billing.noContract")}</p> : null}
      {usage ? (
        <>
          <dl className="pc-usage">
            <div><dt>{t("billing.patients")}</dt><dd className="pc-num">{t("billing.times", { count: number(usage.patientMonths), unit: money(usage.patientUnit, usage) })}</dd></div>
            <div><dt>{t("billing.net")}</dt><dd className="pc-num">{money(usage.net, usage)}</dd></div>
            <div><dt>{t("billing.vat", { rate: number(usage.vatRate) })}</dt><dd className="pc-num">{money(usage.vat, usage)}</dd></div>
            <div><dt>{t("billing.total")}</dt><dd className="pc-usage__total pc-num">{money(usage.total, usage)}</dd></div>
          </dl>
          <p className="pc-caption">{t("billing.closing")}</p>
        </>
      ) : null}
    </section>
  );
}
