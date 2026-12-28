import { ArrowRight, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { recordsPage, type OrgKind, type RecordsLink } from "../../lib/assist/questions";
import { EASE_OUT } from "../../motion";
import { ConsoleLink } from "../../routes/Redirect";
import type { MetricResult } from "../../services/consoleAssist";

interface AnswerCardProps {
  result: MetricResult;
  code?: string;
  kind: OrgKind;
  scopeName: string;
  /** The chosen period's name; null when the server worked out the days. */
  periodLabel: string | null;
  /** Null: this person is not sent to the records page. */
  link: RecordsLink | null;
  isInterpreted?: boolean;
  onNavigate: () => void;
}

/** The number is SQL's, the sentence is ours; no name and no list of people. */
export function AnswerCard({ result, code, kind, scopeName, periodLabel, link, isInterpreted = false, onNavigate }: AnswerCardProps) {
  const { t, i18n } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const isReduced = useReducedMotion() === true;
  const value = code ? (result.breakdown.find((item) => item.code === code)?.count ?? 0) : result.value;
  const sentenceKey = code ? `${result.metric}_${code}` : result.metric;
  const days = result.from && result.to ? new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatRange(new Date(`${result.from}T12:00:00Z`), new Date(`${result.to}T12:00:00Z`)) : null;
  const when = days === null ? t("assist.today") : [periodLabel, days].filter(Boolean).join(", ");
  const page = recordsPage(result.metric, kind);
  return (
    <motion.section
      className="pc-assist__card"
      aria-label={t("assist.answer")}
      initial={isReduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
    >
      {isInterpreted ? <p className="pc-assist__label"><Sparkles size={16} aria-hidden="true" />{t("assist.interpreted")}</p> : null}
      <p className="pc-figure">
        {format.number(value)}
        {result.total === null ? null : <small> / {format.number(result.total)}</small>}
      </p>
      <p className="pc-assist__sentence">{value === 0 ? t(`assist.zero.${sentenceKey}`) : t(`assist.sentence.${sentenceKey}`, { count: value, total: result.total })}</p>
      {!code && result.breakdown.length > 0 ? (
        <ul className="pc-assist__split">
          {result.breakdown.map((item) => (
            <li key={item.code}><span>{t(`assist.kind.${item.code}`, { defaultValue: t("assist.kind.other") })}</span><span className="pc-num">{format.number(item.count)}</span></li>
          ))}
        </ul>
      ) : null}
      {isInterpreted ? <p className="pc-caption">{t("assist.understood", { metric: t(`assist.metric.${result.metric}`), when, scope: scopeName })}</p> : <p className="pc-caption">{when} · {scopeName}</p>}
      {link ? (
        <>
          <ConsoleLink className="pc-link pc-assist__link" to={link.href} onClick={onNavigate}>
            {t(`assist.open.${page}`)}
            <ArrowRight size={16} aria-hidden="true" />
          </ConsoleLink>
          {link.isExact ? null : <p className="pc-caption">{t("assist.currentList")}</p>}
        </>
      ) : null}
    </motion.section>
  );
}
