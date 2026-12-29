import { Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import { EASE_OUT } from "../../motion";
import { ConsoleLink } from "../../routes/Redirect";

/** A record to open (`href`), or something to show in place (`onSelect`). */
export type AiSource = { id: string; label: string } & ({ href: string; onSelect?: never } | { onSelect: () => void; href?: never });

interface AiDraftProps {
  /** The answer as one text; structured or editable content goes in `children` instead. */
  text?: string;
  time: string;
  sources?: readonly AiSource[];
  footnote?: string;
  /** Without it there is no close control (the window or panel around it closes). */
  onClose?: () => void;
  /** Replaces "AI draft" (the ready-made template says it used no model). */
  label?: string;
  children?: ReactNode;
  /** Later waves put their approval button here. */
  action?: ReactNode;
  sourcesLabel?: string;
}

/** A text a model wrote: always labelled, with its time, its sources and what was sent (DESIGN-CONSOLE-AI §2.3). */
export function AiDraft({ text, time, sources = [], footnote, onClose, action, sourcesLabel, label, children }: AiDraftProps) {
  const { t } = useTranslation(AI_NS);
  const isReduced = useReducedMotion() === true;
  return (
    <motion.section
      className="pc-aidraft"
      aria-label={label ?? t("draft.label")}
      initial={isReduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
      exit={{ opacity: 0, transition: { duration: isReduced ? 0 : 0.15 } }}
    >
      <div className="pc-aidraft__head">
        <p className="pc-aidraft__label">{label ? null : <Sparkles size={16} aria-hidden="true" />}{label ?? t("draft.label")}</p>
        <span className="pc-caption pc-num">{time}</span>
        {onClose ? <button type="button" className="pc-aidraft__close" onClick={onClose}>{t("draft.close")}</button> : null}
      </div>
      {text ? <p className="pc-aidraft__text">{text}</p> : null}
      {children}
      {sources.length > 0 ? (
        <div className="pc-aidraft__sources">
          <p className="pc-caption">{sourcesLabel ?? t("draft.sources")}</p>
          <ul>
            {sources.map((source) => (
              <li key={source.id}>
                {source.href === undefined ? (
                  <button type="button" className="pc-aidraft__chip" onClick={source.onSelect}>{source.label}</button>
                ) : (
                  <ConsoleLink className="pc-aidraft__chip" to={source.href}>{source.label}</ConsoleLink>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {action}
      {footnote ? <p className="pc-caption">{footnote}</p> : null}
    </motion.section>
  );
}
