import { useEffect, useRef } from "react";
import { AnimatePresence } from "motion/react";
import { useTranslation } from "react-i18next";
import type { SummaryFlow } from "../../hooks/useBriefingSummary";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { hasListChanged, hiddenOf, rowHref, sectionsOf, visibleSections, type Briefing } from "../../lib/briefingModel";
import { itemKey } from "../../lib/briefingWords";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { AiState} from "../../services/consoleAi";
import { AiConsentDialog } from "../ai/AiConsentDialog";
import { AiDraft, type AiSource } from "../ai/AiDraft";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { BriefingRows } from "./BriefingRows";
import { SummaryButton } from "./SummaryButton";
import { useAiMessage } from "./useAiMessage";

interface ContentProps { briefing: Briefing; state: AiState; flow: SummaryFlow }

export function BriefingContent({ briefing, state, flow }: ContentProps) {
  const { t } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const message = useAiMessage(state);
  const all = sectionsOf(briefing);
  const shown = visibleSections(all);
  const hidden = hiddenOf(briefing, shown);
  const { draft, error } = flow;
  /* A new draft lands below the fold of the dialog: bring it into view. One kept from before stays where it is. */
  const listRef = useRef<HTMLDivElement>(null);
  const seenDraft = useRef(draft?.generatedAt);
  useEffect(() => {
    if (draft?.generatedAt === seenDraft.current) return;
    seenDraft.current = draft?.generatedAt;
    listRef.current?.querySelector(".pc-aidraft")?.scrollIntoView?.({ block: "nearest" });
  }, [draft]);
  const sources: AiSource[] = (draft?.items ?? []).flatMap((item) => {
    const kind = item.section;
    const href = rowHref(item.code, kind, item.facilityId);
    return href ? [{ id: `${item.facilityId ?? "home"}-${item.section}-${item.code}`, href, label: t(itemKey({ code: item.code, kind }), { count: item.count }) }] : [];
  });
  const canRetry = error === "CONSOLE_AI_FAILED" || error === "CONSOLE_AI_MISMATCH";
  const isWarning = error === "CONSOLE_AI_QUOTA" || error === "CONSOLE_AI_RATE";
  /* A limit the button already explains is not said twice. */
  const showsError = error !== null && !(isWarning && state.ai === error);
  return (
    <div className="pc-briefing__body">
      <div className="pc-briefing__side">
        <p className="pc-briefing__total">
          <span className="pc-figure pc-briefing__figure">{format.number(briefing.total)}</span>
          <span className="pc-caption">{t("briefing.waiting")}</span>
        </p>
        <SummaryButton state={state} hasDraft={draft !== null} isWorking={flow.isWorking} onPress={flow.summarize} />
      </div>
      <div className="pc-briefing__list" ref={listRef}>
        <BriefingRows sections={shown} hasHeadings={all.length > 1} />
        {hidden.types > 0 || hidden.jobs > 0 ? (
          <p className="pc-caption pc-num">
            {t("briefing.hidden", { types: t("briefing.types", { count: hidden.types }), jobs: t("briefing.jobs", { count: hidden.jobs }) })}
            {" · "}
            <ConsoleLink className="pc-link" to={PATHS.alerts}>{t("briefing.toAlerts")}</ConsoleLink>
          </p>
        ) : null}
        {flow.isWorking ? <Notice tone="info">{t("briefing.workingNote")}</Notice> : null}
        {showsError && error ? (
          <Notice
            tone={isWarning ? "warning" : "error"}
            action={canRetry ? <Button variant="outline" size="sm" onClick={flow.summarize}>{t("common.retry", { ns: "console" })}</Button> : undefined}
          >
            {message(error)}
          </Notice>
        ) : null}
        {draft && hasListChanged(briefing, draft.total, draft.items) ? (
          <Notice tone="warning" action={state.ai === "ok" ? <Button variant="outline" size="sm" onClick={flow.summarize}>{t("briefing.again")}</Button> : undefined}>
            {t("briefing.changed")}
          </Notice>
        ) : null}
        <AnimatePresence>
          {draft ? <AiDraft key={draft.generatedAt} text={draft.summary} time={format.time(draft.generatedAt)} sources={sources} footnote={t("briefing.footnote")} onClose={flow.close} /> : null}
        </AnimatePresence>
        {/* Stays mounted, so the draft is read once when it arrives; focus does not move. */}
        <p className="pc-sr" role="status">{draft ? t("draft.announce", { text: draft.summary }) : ""}</p>
      </div>
      {flow.isAsking ? <AiConsentDialog onClose={flow.declined} onGranted={flow.allowed} /> : null}
    </div>
  );
}
