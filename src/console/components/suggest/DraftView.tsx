import { CheckCircle2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useMedia } from "../../../hooks/useMedia";
import { useAiState } from "../../hooks/useConsoleAi";
import { showFlash } from "../../hooks/flash";
import { useOnline } from "../../hooks/useOnline";
import { useOrgScope } from "../../hooks/useOrgScope";
import { usePublishPlan } from "../../hooks/usePublishPlan";
import { useSuggestText, type SuggestText } from "../../hooks/useSuggestText";
import { useUnsavedGuard } from "../../hooks/useUnsavedGuard";
import { weekDays } from "../../lib/schedule/week";
import { itemsOf, rowsOf, shownItems, type Item, type RowsBy, type Shown } from "../../lib/suggest/items";
import type { DayNote } from "../../lib/suggest/dayNotes";
import type { Change } from "../../lib/suggest/recheck";
import { emptyCount, filledSlots, withPick, type Plan } from "../../lib/suggest/plan";
import { flaggedRest } from "../../lib/suggest/rules";
import { busyOf, factsOf } from "../../lib/suggest/solver";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Segment } from "../ui/Segment";
import { ChangeList } from "./ChangeList";
import { DraftBar } from "./DraftBar";
import { DraftDays } from "./DraftDays";
import { DraftGrid } from "./DraftGrid";
import { PublishDialog } from "./PublishDialog";
import { SlotDrawer } from "./SlotDrawer";
import "../../styles/suggest.css";

/** The roster grid needs this width; below it the week becomes a day strip and a list. */
const NARROW = "(max-width: 719px)";

export interface DraftViewProps {
  plan: Plan;
  onPlan: (plan: Plan) => void;
  /** Back to the plan; the draft is gone. */
  onLeave: () => void;
  onAgain: () => void;
  footer?: (items: readonly Item[], text: SuggestText) => ReactNode;
  /** The same warnings for the narrow layout, one day at a time. */
  dayNotes?: (items: readonly Item[], text: SuggestText) => readonly DayNote[];
  facilityId: string | null;
}

/** The whole draft. Held in memory: nothing is written until the person publishes. */
export function DraftView({ plan, onPlan, onLeave, onAgain, footer, dayNotes, facilityId }: DraftViewProps) {
  const text = useSuggestText(plan.inputs);
  const { t } = text;
  const { orgId } = useOrgScope();
  const isHome = plan.inputs.mode === "home";
  const isNarrow = useMedia(NARROW);
  const isOnline = useOnline();
  const isDemo = useAiState().data?.isDemo === true;
  const [shown, setShown] = useState<Shown>("all");
  const [by, setBy] = useState<RowsBy>(isHome ? "patient" : "carer");
  const [openId, setOpenId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [leaving, setLeaving] = useState<"back" | "again" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [changes, setChanges] = useState<readonly Change[]>([]);
  const { publish, progress } = usePublishPlan(orgId, facilityId, onPlan);
  const mark = useUnsavedGuard(t("draft.leaveAsk"));
  useEffect(() => mark("draft", plan.slots.length > 0), [mark, plan.slots.length]);

  const items = itemsOf(plan);
  const visible = shownItems(items, shown);
  const days = weekDays(plan.inputs.weekStart);
  const filled = filledSlots(plan).length;
  const empty = emptyCount(plan);
  const failed = Object.keys(plan.failed).length;
  const nameOf = (id: string) => (by === "patient" ? text.target(id) : text.member(id));
  const rows = rowsOf(visible, by, nameOf, t("draft.emptyRow"), "…");
  const detailOf = (item: Item) => (item.kind === "empty" ? (by === "carer" && isHome ? text.target(item.targetId) : "") : by === "patient" ? text.member(item.memberId) : isHome ? text.target(item.targetId) : "");
  const withKnown = isHome ? filledSlots(plan).filter((slot) => {
    const member = plan.inputs.staff.find((item) => item.memberId === plan.picks[slot.id]);
    return member !== undefined && factsOf(plan.inputs, member, busyOf(plan.inputs, plan.slots, plan.picks, slot.id).get(member.memberId) ?? [], slot).history > 0;
  }).length : 0;
  const shortRest = new Set(filledSlots(plan).filter((slot) => flaggedRest(plan.inputs, busyOf(plan.inputs, plan.slots, plan.picks, slot.id).get(plan.picks[slot.id] ?? "") ?? [], slot) !== null).map((slot) => slot.id));
  const open = (item: Item) => setOpenId(item.slotId);
  const leave = (to: "back" | "again") => {
    mark("draft", false);
    if (to === "back") onLeave();
    else onAgain();
  };
  const ask = (to: "back" | "again") => (plan.slots.length > 0 ? setLeaving(to) : leave(to));
  const run = async () => {
    setNotice(null);
    setChanges([]);
    const outcome = await publish(plan);
    setIsConfirming(false);
    if (!outcome) return;
    if (outcome.kind === "unread") return setNotice(t("publish.unread"));
    if (outcome.kind === "changed") return setChanges(outcome.changes);
    if (outcome.failed > 0) return setNotice(t("publish.partial", { added: outcome.added, failed: outcome.failed }));
    showFlash(t("publish.done", { added: outcome.added, empty: emptyCount(outcome.plan) }));
    leave("back");
  };
  const summary = plan.slots.length === 0 ? "" : filled === 0 ? t("draft.noneFilled") : empty === 0 ? t("draft.allFilled")
    : t(isHome ? "draft.summary" : "draft.summaryUnit", { total: plan.slots.length, filled, empty, same: withKnown });
  return (
    <div className="pc-stack pc-draft">
      <DraftBar text={text} count={filled} hasFailed={failed > 0} blocked={isDemo ? t("draft.demo") : isOnline ? null : t("draft.offline")} onBack={() => ask("back")} onAgain={() => ask("again")} onPublish={() => setIsConfirming(true)} />
      <p className="pc-draft__summary pc-num" role="status">
        {filled > 0 && empty === 0 ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
        {summary}
      </p>
      {shortRest.size > 0 ? <p className="pc-suggest-warn pc-draft__rest" role="status">{t("draft.restCount", { count: shortRest.size })}</p> : null}
      {notice ? <p className="pc-slot__failed" role="alert">{notice}</p> : null}
      {changes.length > 0 ? <ChangeList changes={changes} text={text} /> : null}
      <section className="pc-card pc-panel" aria-label={t("draft.caption", { range: text.range })}>
        <div className="pc-panel__bar">
          <Segment label={t("draft.show")} value={shown} options={[{ value: "all", label: t("draft.all") }, { value: "empty", label: t("draft.empty"), count: empty }, { value: "recorded", label: t("draft.recorded"), count: plan.recorded.length }]} onChange={setShown} />
          {isHome && !isNarrow ? <Segment label={t("draft.view")} value={by} options={[{ value: "patient", label: t("draft.byPatient") }, { value: "carer", label: t("draft.byCarer") }]} onChange={setBy} /> : null}
        </div>
        {visible.length === 0 ? <p className="pc-caption">{t("draft.noneHere")}</p> : isNarrow ? (
          <DraftDays notes={dayNotes?.(items, text)} days={days} items={visible} text={text} failed={plan.failed} shortRest={shortRest} detailOf={(item) => (item.kind === "empty" ? "" : text.member(item.memberId))} onOpen={open} />
        ) : (
          <DraftGrid rows={rows} days={days} items={visible} by={by} head={t(!isHome ? "draft.person" : by === "patient" ? "draft.patient" : "draft.carer")} text={text} failed={plan.failed} shortRest={shortRest} detailOf={detailOf} onOpen={open} footer={footer?.(items, text)} />
        )}
      </section>
      <SlotDrawer plan={plan} slot={plan.slots.find((slot) => slot.id === openId) ?? null} text={text} onClose={() => setOpenId(null)} onPick={(slotId, memberId) => onPlan(withPick(plan, slotId, memberId))} />
      {isConfirming ? <PublishDialog count={filled} empty={empty} progress={progress} text={text} onConfirm={() => void run()} onClose={() => setIsConfirming(false)} /> : null}
      {leaving ? (
        <Dialog title={t("draft.leaveTitle")} onClose={() => setLeaving(null)}>
          <p>{t("draft.leaveBody")}</p>
          <div className="pc-dialog__actions">
            <Button variant="ghost" onClick={() => setLeaving(null)}>{t("draft.stay")}</Button>
            <Button variant="danger" onClick={() => leave(leaving)}>{t("draft.discard")}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
