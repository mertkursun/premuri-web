import { X } from "lucide-react";
import type { SuggestText } from "../../hooks/useSuggestText";
import { weeklyLimit } from "../../lib/suggest/rules";
import { busyOf, candidatesFor, type Facts } from "../../lib/suggest/solver";
import type { Plan } from "../../lib/suggest/plan";
import type { Block, BlockCode, Slot } from "../../lib/suggest/types";
import { Button } from "../ui/Button";
import { Drawer } from "../ui/Drawer";

interface Props { plan: Plan; slot: Slot | null; text: SuggestText; onPick: (slotId: string, memberId: string | null) => void; onClose: () => void }
const OTHERS = 5;

export function SlotDrawer({ slot, onClose, text, ...rest }: Props) {
  const label = slot ? `${text.target(slot.targetId)}, ${text.format.day(slot.day)}, ${text.hours(slot)}` : "";
  return (
    <Drawer isOpen={slot !== null} side="end" label={label} onClose={onClose}>
      {slot ? <Body {...rest} slot={slot} text={text} onClose={onClose} label={label} /> : null}
    </Drawer>
  );
}

function Body({ plan, slot, text, onPick, onClose, label }: Props & { slot: Slot; label: string }) {
  const { t } = text;
  const { inputs } = plan;
  const busy = busyOf(inputs, plan.slots, plan.picks, slot.id);
  const { eligible, blocked } = candidatesFor(inputs, slot, busy);
  const pickedId = plan.picks[slot.id] ?? null;
  const picked = eligible.find((item) => item.member.memberId === pickedId) ?? null;
  const number = (value: number) => Math.round(value * 10) / 10;
  const reasons = (facts: Facts): string[] => [
    facts.history > 0 ? t(inputs.mode === "home" ? "why.historyHome" : "why.historyUnit", { count: facts.history }) : "",
    facts.area ? t("why.area", { area: facts.area }) : "",
    facts.isSameTeam ? t("why.team") : "",
    t("why.hours", { hours: number(facts.hours), limit: weeklyLimit(inputs) }),
    facts.night === null ? "" : t("why.night", { percent: facts.night }),
    facts.rest === null ? "" : t("why.rest", { hours: number(facts.rest) }),
  ].filter(Boolean);
  const blockText = (block: Block): string => {
    if (block.code === "notAssigned") return t(inputs.mode === "home" ? "block.notAssignedHome" : "block.notAssignedUnit");
    return t(`block.${block.code}`, { hours: number(block.hours ?? 0), min: inputs.settings.minRestHours, limit: weeklyLimit(inputs) });
  };
  const tally = blocked.reduce<Partial<Record<BlockCode, number>>>((sum, { block }) => ({ ...sum, [block.code]: (sum[block.code] ?? 0) + 1 }), {});
  const failure = plan.failed[slot.id];
  return (
    <div className="pc-slot">
      <div className="pc-slot__head">
        <h2>{label}</h2>
        <button type="button" className="pc-icon-btn" aria-label={t("slot.close")} onClick={onClose}><X size={18} aria-hidden="true" /></button>
      </div>
      {failure ? <p className="pc-slot__failed" role="alert">{t("publish.failedBadge")}: {t(failure, { ns: "console" })}</p> : null}
      {picked ? (
        <section>
          <h3>{t("slot.picked")}</h3>
          <p className="pc-slot__name">{picked.member.name}</p>
          {picked.facts.rest === null ? null : <p className="pc-suggest-warn">{t("slot.rest", { hours: number(picked.facts.rest), min: inputs.settings.minRestHours })}</p>}
          <h4>{t("slot.why")}</h4>
          <ul>{reasons({ ...picked.facts, rest: null }).map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
      ) : (
        <section>
          <h3>{t(eligible.length === 0 ? "slot.unfilled" : "slot.vacant")}</h3>
          <p className="pc-caption">{Object.entries(tally).map(([code, count]) => t(`tally.${code}`, { count })).join(" · ")}</p>
        </section>
      )}
      {eligible.some((item) => item !== picked) ? (
        <section>
          <h3>{t("slot.others")}</h3>
          <ul className="pc-slot__others">
            {eligible.filter((item) => item !== picked).slice(0, OTHERS).map(({ member, facts }) => (
              <li key={member.memberId}>
                <span><strong>{member.name}</strong><span className="pc-caption">{reasons(facts).join(" · ")}</span></span>
                <Button variant="outline" size="sm" aria-label={t("slot.chooseName", { name: member.name })} onClick={() => onPick(slot.id, member.memberId)}>{t("slot.choose")}</Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {blocked.length > 0 ? (
        <details>
          <summary>{t("slot.blocked", { count: blocked.length })}</summary>
          <ul>{blocked.map(({ member, block }) => <li key={member.memberId}><strong>{member.name}</strong> · {blockText(block)}</li>)}</ul>
        </details>
      ) : null}
      {picked ? <Button variant="danger-outline" onClick={() => onPick(slot.id, null)}>{t("slot.remove")}</Button> : null}
    </div>
  );
}
