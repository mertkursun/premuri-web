import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { filledSlots, withFailure, withPublished, type Plan } from "../lib/suggest/plan";
import { recheck, type Change } from "../lib/suggest/recheck";
import type { Slot } from "../lib/suggest/types";
import { createUnitShift } from "../services/facility/roster";
import { fetchRosterInputs } from "../services/rosterInputs";
import type { OrgResult } from "../services/orgSession";
import { createShift } from "../services/shifts";
import { facilityKeys } from "./facility/keys";
import { keys } from "./queryKeys";

export interface Progress { done: number; total: number }
/** `unread`: the facts could not be read again. `changed`: they differ from the draft. Nothing is written in either. */
export type Outcome =
  | { kind: "unread" }
  | { kind: "changed"; changes: Change[] }
  | { kind: "sent"; plan: Plan; added: number; failed: number };

/** Writes go through the same two calls as adding a shift by hand; the server checks each one again. */
function write(orgId: string, plan: Plan, slot: Slot): Promise<OrgResult<unknown>> {
  const member = plan.inputs.staff.find((item) => item.memberId === plan.picks[slot.id]);
  const startsAt = new Date(slot.start).toISOString();
  const endsAt = new Date(slot.end).toISOString();
  if (plan.inputs.mode === "facility") return createUnitShift(slot.targetId, { memberId: member?.memberId ?? "", startsAt, endsAt, templateId: slot.templateId, isLead: false });
  const groupId = plan.inputs.patients.find((item) => item.id === slot.targetId)?.groupId ?? "";
  return createShift(orgId, { groupId, caregiverUserId: member?.userId ?? "", startsAt, endsAt, note: null });
}

export function usePublishPlan(orgId: string, facilityId: string | null, onPlan: (plan: Plan) => void) {
  const client = useQueryClient();
  const [progress, setProgress] = useState<Progress | null>(null);
  const isRunning = useRef(false);
  const send = async (start: Plan): Promise<Outcome> => {
    const queue = filledSlots(start);
    let plan = start;
    let added = 0;
    for (const [index, slot] of queue.entries()) {
      setProgress({ done: index, total: queue.length });
      const result = await write(orgId, plan, slot);
      if (result.ok) added += 1;
      plan = result.ok ? withPublished(plan, slot) : withFailure(plan, slot.id, result.error.messageKey);
      onPlan(plan);
    }
    void client.invalidateQueries({ queryKey: keys.allShifts(orgId) });
    void client.invalidateQueries({ queryKey: facilityKeys.shiftsOf(orgId) });
    return { kind: "sent", plan, added, failed: queue.length - added };
  };
  /* The draft may be old: the facts are read again and every pick is checked before the first write. */
  const publish = async (start: Plan): Promise<Outcome | null> => {
    if (isRunning.current) return null;
    isRunning.current = true;
    setProgress({ done: 0, total: filledSlots(start).length });
    try {
      const fresh = await fetchRosterInputs(orgId, start.inputs.weekStart, facilityId);
      if (!fresh.ok) return { kind: "unread" };
      const { plan, changes } = recheck(start, fresh.data, Date.now());
      onPlan(plan);
      return changes.length > 0 ? { kind: "changed", changes } : await send(plan);
    } finally {
      isRunning.current = false;
      setProgress(null);
    }
  };
  return { publish, progress };
}
