import { Sparkles } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAiState } from "../../../hooks/useConsoleAi";
import { useHandoverSummary } from "../../../hooks/useHandoverSummary";
import { useHealthGate } from "../../../hooks/useHealthGate";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { AI_NS } from "../../../i18n/ns";
import { healthAccess } from "../../../lib/healthAi/access";
import type { AiState } from "../../../services/consoleAi";
import { useAiMessage } from "../../briefing/useAiMessage";
import { Button } from "../../ui/Button";
import { Drawer } from "../../ui/Drawer";
import { HandoverSummaryPanel, type HandoverContext } from "./HandoverSummaryPanel";

interface Props extends HandoverContext {
  unitId: string | null;
  patientId: string | null;
  hours: 12 | 24;
}

/** [Summarize] and its side panel. Nothing while the feature or the health release is off. */
export function HandoverSummaryButton(props: Props) {
  const state = useAiState().data;
  const access = healthAccess(state, "handover");
  if (!state || access === "hidden") return null;
  return <Entry {...props} state={state} isBlocked={access === "blocked"} />;
}

function Entry({ state, isBlocked, unitId, patientId, hours, ...context }: Props & { state: AiState; isBlocked: boolean }) {
  const { t, i18n } = useTranslation(AI_NS);
  const { orgId } = useOrgScope();
  const message = useAiMessage(state);
  const gate = useHealthGate("handover");
  const summary = useHandoverSummary({ orgId, unitId, patientId, hours }, i18n.language.startsWith("en") ? "en" : "tr", gate.askConsent);
  const isResident = (summary.state?.step === "done" || summary.state?.step === "failed") && summary.state.sources?.mode === "resident";
  const [isOpen, setIsOpen] = useState(false);
  const reasonId = useId();
  /* The health notice may still be open when the panel mounts, so the panel cannot know its opener. */
  const opener = useRef<HTMLButtonElement>(null);
  const open = () => {
    if (isBlocked) return;
    /* A finished summary is in memory: opening it sends nothing to the model, but the records are read again. */
    if (summary.state?.step === "done") {
      setIsOpen(true);
      summary.recheck();
    } else gate.guard(() => {
      setIsOpen(true);
      summary.load();
    });
  };
  return (
    <>
      <Button ref={opener} variant="soft" className="pc-ai-entry" aria-disabled={isBlocked || undefined} aria-describedby={isBlocked ? reasonId : undefined} onClick={open}>
        <Sparkles size={16} aria-hidden="true" />
        {t(patientId ? "handover.openPatient" : "handover.open")}
      </Button>
      {isBlocked && state.ai !== "ok" ? <p id={reasonId} className="pc-caption pc-ai-entry__reason">{message(state.ai)}</p> : null}
      <Drawer side="end" isOpen={isOpen} label={t(patientId && !isResident ? "handover.titlePatient" : "handover.title")} onClose={() => setIsOpen(false)} returnFocus={() => opener.current}>
        <HandoverSummaryPanel {...context} state={summary.state} aiState={state} isPatient={patientId !== null} hours={hours} onRetry={() => gate.guard(() => summary.load(true))} onClose={() => setIsOpen(false)} />
      </Drawer>
      {gate.dialog}
    </>
  );
}
