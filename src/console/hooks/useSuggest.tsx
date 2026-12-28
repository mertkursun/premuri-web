import { CalendarCheck2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SuggestDialog, type SuggestTarget } from "../components/suggest/SuggestDialog";
import { Button } from "../components/ui/Button";
import { SUGGEST_NS } from "../i18n/ns";
import { addDays, localDay } from "../lib/format";
import type { Plan } from "../lib/suggest/plan";
import { goTo, useConsoleLocation } from "../routes/location";
import { useCoordinatorUnits } from "./facility/queries";
import { useStaff } from "./orgQueries";
import { useHasFeature } from "./useConsoleAi";
import { useNow } from "./useNow";
import { useOrgScope } from "./useOrgScope";

/** The server takes no shift further ahead than this. */
const MAX_AHEAD_DAYS = 90;

interface Options extends SuggestTarget {
  isPast: boolean;
  /** The address of this week's plan and of its draft. */
  planUrl: string;
  draftUrl: string;
  onTemplates?: () => void;
}

/** The button, the preparation window and the draft held for the week that is open. Nothing without the feature. */
export function useSuggest({ isPast, planUrl, draftUrl, onTemplates, ...target }: Options) {
  const { t } = useTranslation(SUGGEST_NS);
  const { orgId, role, userId, timeZone } = useOrgScope();
  const { query } = useConsoleLocation();
  const hasFeature = useHasFeature("shifts");
  /* The server refuses home care to a coordinator who is bound to units; facility rosters stay open to them. */
  const isHomeCoordinator = hasFeature && role === "coordinator" && target.facilityId === null;
  const staff = useStaff(orgId);
  const bound = useCoordinatorUnits(orgId, isHomeCoordinator);
  const myId = staff.data?.find((item) => item.userId === userId)?.memberId;
  const isOn = hasFeature && !(isHomeCoordinator && (!myId || !bound.data || bound.data.some((item) => item.memberId === myId)));
  const lastWeek = addDays(localDay(useNow(), timeZone), MAX_AHEAD_DAYS);
  const closed = isPast ? "pastWeek" : target.weekStart > lastWeek ? "tooFar" : null;
  const [held, setHeld] = useState<{ key: string; plan: Plan } | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const key = `${orgId}|${target.facilityId ?? ""}|${target.unitId ?? ""}|${target.weekStart}`;
  const isDraftUrl = query.get("view") === "draft";
  const plan = isOn && held?.key === key ? held.plan : null;
  useEffect(() => {
    if (isDraftUrl && !plan) goTo(planUrl, { replace: true });
  }, [isDraftUrl, plan, planUrl]);

  const button: ReactNode = isOn ? (
    <>
      <Button variant="outline" aria-disabled={closed !== null || undefined} aria-describedby={closed ? "suggest-closed" : undefined} onClick={() => { if (!closed) setIsAsking(true); }}>
        <CalendarCheck2 size={16} aria-hidden="true" />
        {t("open")}
      </Button>
      {closed ? <span id="suggest-closed" className="pc-caption pc-suggest-past">{t(closed)}</span> : null}
    </>
  ) : null;
  const dialog: ReactNode = isAsking ? (
    <SuggestDialog
      target={target}
      onClose={() => setIsAsking(false)}
      onTemplates={onTemplates ? () => { setIsAsking(false); onTemplates(); } : undefined}
      onReady={(next) => {
        setIsAsking(false);
        setHeld({ key, plan: next });
        goTo(draftUrl);
      }}
    />
  ) : null;
  return {
    button,
    dialog,
    draft: isDraftUrl && plan ? {
      plan,
      facilityId: target.facilityId,
      onPlan: (next: Plan) => setHeld({ key, plan: next }),
      onLeave: () => { setHeld(null); goTo(planUrl, { replace: true }); },
      onAgain: () => { setHeld(null); goTo(planUrl, { replace: true }); setIsAsking(true); },
    } : null,
  };
}
