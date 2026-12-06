import { Baby, CalendarHeart, HeartPulse, Sprout, UsersRound, type LucideIcon } from "lucide-react";

export type AreaId = "personal" | "care" | "baby" | "cycle" | "pregnancy";

export interface Area {
  id: AreaId;
  Icon: LucideIcon;
}

/** The five things Premuri does: the entries of the home page hub, each with a story that plays on the same page. */
export const AREAS: readonly Area[] = [
  { id: "personal", Icon: HeartPulse },
  { id: "care", Icon: UsersRound },
  { id: "baby", Icon: Baby },
  { id: "cycle", Icon: CalendarHeart },
  { id: "pregnancy", Icon: Sprout },
];
