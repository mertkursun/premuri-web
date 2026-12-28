import type { UseQueryResult } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useIsOnline } from "../../hooks/useAssist";
import { AI_NS } from "../../i18n/ns";
import type { AiState } from "../../services/consoleAi";
import type { MetricScopes } from "../../services/consoleAssist";
import type { OrgError } from "../../services/errors";
import { Notice } from "../ui/Notice";
import { Segment } from "../ui/Segment";
import { AskPane } from "./AskPane";
import { HelpPane } from "./HelpPane";

export type AssistPane = "ask" | "help";

interface AssistPanelProps {
  state: AiState;
  scopes: UseQueryResult<MetricScopes | null, OrgError>;
  hasAsk: boolean;
  hasHelp: boolean;
  initialPane: AssistPane;
  onPane: (pane: AssistPane) => void;
  askConsent: (pane: AssistPane, then: () => void) => void;
  onClose: () => void;
}

export function AssistPanel({ state, scopes, hasAsk, hasHelp, initialPane, onPane, askConsent, onClose }: AssistPanelProps) {
  const { t } = useTranslation(AI_NS);
  const isOnline = useIsOnline();
  const [chosen, setChosen] = useState<AssistPane>(initialPane);
  const pane: AssistPane = !hasAsk ? "help" : !hasHelp ? "ask" : chosen;
  const isBoth = hasAsk && hasHelp;
  return (
    <div className="pc-assist">
      <div className="pc-assist__head">
        {/* A native dialog focuses the element carrying `autofocus`; React's own prop does not write the attribute. */}
        <h2 tabIndex={-1} ref={(node) => node?.setAttribute("autofocus", "")}>
          {isBoth ? t("assist.title") : t(`assist.pane.${pane}`)}
        </h2>
        <button type="button" className="pc-icon-btn" aria-label={t("assist.close")} onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
        {isBoth ? (
          <Segment
            label={t("assist.panes")}
            value={pane}
            options={[{ value: "ask", label: t("assist.pane.ask") }, { value: "help", label: t("assist.pane.help") }]}
            onChange={(next) => {
              setChosen(next);
              onPane(next);
            }}
          />
        ) : null}
      </div>
      {isOnline ? null : <div className="pc-assist__offline"><Notice tone="warning">{t("assist.offline")}</Notice></div>}
      {/* Both stay mounted, so an answer survives a look at the other pane. */}
      {hasAsk ? (
        <div className="pc-assist__pane" hidden={pane !== "ask"}>
          <AskPane state={state} scopes={scopes} askConsent={(then) => askConsent("ask", then)} onNavigate={onClose} />
        </div>
      ) : null}
      {hasHelp ? (
        <div className="pc-assist__pane" hidden={pane !== "help"}>
          <HelpPane state={state} isShown={pane === "help"} askConsent={(then) => askConsent("help", then)} />
        </div>
      ) : null}
    </div>
  );
}
