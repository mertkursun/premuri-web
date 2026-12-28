import { CircleCheck } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useBriefing } from "../../hooks/useBriefing";
import { useAiState } from "../../hooks/useConsoleAi";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import type { Briefing } from "../../lib/briefingModel";
import type { AiState } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { BriefingContent } from "./BriefingContent";

/**
 * "Sabah brifingi" (DESIGN-CONSOLE-AI §3). Drawn only once the server says the briefing is switched on and has the
 * function; before that, and on any doubt, the page is as it was. Live alerts never wait for it.
 */
export function BriefingCard({ facilityId = null }: { facilityId?: string | null }) {
  const state = useAiState().data;
  if (!state?.features.includes("briefing")) return null;
  return <Briefed key={facilityId ?? "all"} state={state} facilityId={facilityId} />;
}

function Shell({ generatedAt, children }: { generatedAt?: string; children: ReactNode }) {
  const { t } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const titleId = useId();
  return (
    <section className="pc-card pc-briefing" aria-labelledby={titleId}>
      <div className="pc-briefing__head">
        <h2 id={titleId} className="pc-subtitle">{t("briefing.title")}</h2>
        {generatedAt ? <span className="pc-caption pc-num">{`${format.date(generatedAt)} · ${format.time(generatedAt)}`}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Briefed({ state, facilityId }: { state: AiState; facilityId: string | null }) {
  const { t } = useTranslation(AI_NS);
  const query = useBriefing(facilityId, true);
  const data: Briefing | null | undefined = query.data;
  if (data === null) return null;
  /* A contract that is over is an answer, not a failure: no retry, and no list kept from before it ended. */
  if (query.error?.code === "ORG_CONTRACT_INACTIVE") {
    return (
      <Shell>
        <Notice tone="warning">{t("errors.org.ORG_CONTRACT_INACTIVE", { ns: "console" })}</Notice>
      </Shell>
    );
  }
  if (!data) {
    return (
      <Shell>
        {query.error ? (
          <Notice key="error" tone="error" action={<Button variant="outline" size="sm" onClick={() => void query.refetch()}>{t("common.retry", { ns: "console" })}</Button>}>
            {t("briefing.error")}
          </Notice>
        ) : (
          <p key="loading" className="pc-caption" role="status">{t("briefing.loading")}</p>
        )}
      </Shell>
    );
  }
  return (
    <Shell generatedAt={data.generatedAt}>
      {data.total === 0 ? (
        <div key="nothing" className="pc-softrow" data-tone="success">
          <span className="pc-softrow__icon" aria-hidden="true"><CircleCheck size={18} /></span>
          <p>{t("briefing.nothing")}</p>
        </div>
      ) : (
        <BriefingContent key="list" briefing={data} state={state} facilityId={facilityId} onStale={() => void query.refetch()} />
      )}
    </Shell>
  );
}
