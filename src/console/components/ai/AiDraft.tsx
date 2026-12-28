import { Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import { EASE_OUT } from "../../motion";
import { ConsoleLink } from "../../routes/Redirect";

export interface AiSource { id: string; label: string; href: string }

interface AiDraftProps {
  text: string;
  time: string;
  sources: readonly AiSource[];
  footnote: string;
  onClose: () => void;
  /** Later waves put their approval button here. */
  action?: ReactNode;
}

/** A text a model wrote: always labelled, with its time, its sources and what was sent (DESIGN-CONSOLE-AI §2.3). */
export function AiDraft({ text, time, sources, footnote, onClose, action }: AiDraftProps) {
  const { t } = useTranslation(AI_NS);
  const isReduced = useReducedMotion() === true;
  return (
    <motion.section
      className="pc-aidraft"
      aria-label={t("draft.label")}
      initial={isReduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
      exit={{ opacity: 0, transition: { duration: isReduced ? 0 : 0.15 } }}
    >
      <div className="pc-aidraft__head">
        <p className="pc-aidraft__label"><Sparkles size={16} aria-hidden="true" />{t("draft.label")}</p>
        <span className="pc-caption pc-num">{time}</span>
        <button type="button" className="pc-aidraft__close" onClick={onClose}>{t("draft.close")}</button>
      </div>
      <p className="pc-aidraft__text">{text}</p>
      {sources.length > 0 ? (
        <div className="pc-aidraft__sources">
          <p className="pc-caption">{t("draft.sources")}</p>
          <ul>
            {sources.map((source) => <li key={source.id}><ConsoleLink className="pc-aidraft__chip" to={source.href}>{source.label}</ConsoleLink></li>)}
          </ul>
        </div>
      ) : null}
      {action}
      <p className="pc-caption">{footnote}</p>
    </motion.section>
  );
}
