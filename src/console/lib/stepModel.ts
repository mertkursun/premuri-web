import type { StepStatus } from "../types/step";

export type StepLabel = "enrolled" | "missing" | "oldApp" | "renewing" | "waiting";

/** Null for a console role without a code in the app: the console itself already wants a second step from them. */
export function stepLabel(status: StepStatus): StepLabel | null {
  if (status.state === "enrolled") return "enrolled";
  if (status.state === "confirm_wait") return "waiting";
  if (status.state === "reset_pending") return "renewing";
  if (status.role !== "caregiver") return null;
  return status.clientSeenAt === null ? "oldApp" : "missing";
}

/**
 * Required, or somebody already has a code. Otherwise the console stays as it was instead of calling every carer unprotected.
 */
export const isStepInUse = (rows: readonly StepStatus[] | null | undefined): rows is readonly StepStatus[] => (rows ?? []).some((row) => row.isRequired || row.state !== "not_enrolled");
