import type { UseQueryResult } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SummaryFlow } from "../../hooks/useBriefingSummary";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import type { Briefing } from "../../lib/briefingModel";
import type { AiState } from "../../services/consoleAi";
import type { OrgError } from "../../services/errors";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { BriefingContent } from "./BriefingContent";

interface BriefingDialogProps {
  query: UseQueryResult<Briefing | null, OrgError>;
  state: AiState;
  flow: SummaryFlow;
  onClose: () => void;
}

export function BriefingDialog({ query, state, flow, onClose }: BriefingDialogProps) {
  const { t } = useTranslation(AI_NS);
  return (
    <Dialog title={t("briefing.title")} onClose={onClose} isWide>
      {/* A followed link (the in-app router takes the click over) leaves the dialog behind. */}
      <div
        className="pc-briefing"
        onClick={(event) => {
          if (event.defaultPrevented && event.target instanceof Element && event.target.closest("a")) onClose();
        }}
      >
        <Body query={query} state={state} flow={flow} />
      </div>
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onClose}>{t("common.close", { ns: "console" })}</Button>
      </div>
    </Dialog>
  );
}

function Body({ query, state, flow }: Pick<BriefingDialogProps, "query" | "state" | "flow">) {
  const { t } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const data = query.data;
  /* A contract that is over is an answer, not a failure: no retry, and no list kept from before it ended. */
  if (query.error?.code === "ORG_CONTRACT_INACTIVE") return <Notice tone="warning">{t("errors.org.ORG_CONTRACT_INACTIVE", { ns: "console" })}</Notice>;
  if (!data) {
    return query.error ? (
      <Notice tone="error" action={<Button variant="outline" size="sm" onClick={() => void query.refetch()}>{t("common.retry", { ns: "console" })}</Button>}>
        {t("briefing.error")}
      </Notice>
    ) : (
      <p className="pc-caption" role="status">{t("briefing.loading")}</p>
    );
  }
  return (
    <>
      <p className="pc-caption pc-num">{`${format.date(data.generatedAt)} · ${format.time(data.generatedAt)}`}</p>
      {data.total === 0 ? (
        <div className="pc-softrow" data-tone="success">
          <span className="pc-softrow__icon" aria-hidden="true"><CircleCheck size={18} /></span>
          <p>{t("briefing.nothing")}</p>
        </div>
      ) : (
        <BriefingContent briefing={data} state={state} flow={flow} />
      )}
    </>
  );
}
