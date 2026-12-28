import {
  BellRing, ClipboardList, DoorOpen, FileText, HandHeart, ListChecks, LogOut, MapPin, MessageSquareText, Moon, PhoneCall, Pill, ShieldCheck, Siren, Sunrise,
  TriangleAlert, CalendarClock, CalendarDays, type LucideIcon,
} from "lucide-react";
import type { EnterpriseType } from "../../../config/enterprise";
import type { ShotId } from "../../../config/enterpriseShots";

/** Where a step of the day happens; "optional" is a step the organisation has to switch on. */
export type Where = "mobile" | "console" | "optional";
interface Step { id: string; Icon: LucideIcon; where: readonly Where[] }
interface Entry { id: string; Icon: LucideIcon; isOptional?: boolean }

export interface TypePageSpec {
  hero: ShotId;
  day: readonly Step[];
  /** Phone screens beside or under the day. */
  phones: readonly ShotId[];
  shots: readonly { id: string; shot: ShotId; isOptional?: boolean }[];
  /** What else the console holds for this kind, without a picture. */
  extras: readonly Entry[];
  family: readonly Entry[];
  setup: readonly string[];
  faq: readonly string[];
}

/** What each kind's page is made of; every text is under `<kind>.<section>.<id>` in enterpriseTypes.json. */
export const TYPE_PAGES: Readonly<Record<EnterpriseType, TypePageSpec>> = {
  homeCare: {
    hero: "homecareShifts",
    day: [
      { id: "plan", Icon: CalendarDays, where: ["console"] },
      { id: "checkIn", Icon: MapPin, where: ["mobile"] },
      { id: "care", Icon: Pill, where: ["mobile"] },
      { id: "alert", Icon: Siren, where: ["console"] },
      { id: "checkOut", Icon: LogOut, where: ["mobile", "console"] },
    ],
    phones: ["homecareVisit"],
    shots: [{ id: "visits", shot: "homecareVisits" }, { id: "alerts", shot: "homecareAlerts" }],
    extras: [{ id: "reports", Icon: FileText }, { id: "bulk", Icon: ListChecks }, { id: "line", Icon: PhoneCall }],
    family: [{ id: "consent", Icon: ShieldCheck }, { id: "follow", Icon: HandHeart }, { id: "records", Icon: ClipboardList }],
    setup: ["contract", "patients", "staff", "shifts"],
    faq: ["carers", "signup", "offline", "location", "price"],
  },
  careHome: {
    hero: "careBoard",
    day: [
      { id: "morning", Icon: Sunrise, where: ["mobile", "console"] },
      { id: "round", Icon: Pill, where: ["mobile"] },
      { id: "incident", Icon: TriangleAlert, where: ["mobile", "console"] },
      { id: "family", Icon: BellRing, where: ["optional"] },
      { id: "evening", Icon: Moon, where: ["mobile", "console"] },
    ],
    phones: ["staffUnit", "staffRound", "staffIncident", "staffHandover"],
    shots: [{ id: "beds", shot: "careBeds" }, { id: "mar", shot: "careMar" }, { id: "incidents", shot: "careIncidents" }, { id: "handover", shot: "careHandover" }],
    extras: [{ id: "daily", Icon: ClipboardList }, { id: "visitors", Icon: DoorOpen }, { id: "roster", Icon: CalendarClock }],
    family: [{ id: "summary", Icon: MessageSquareText, isOptional: true }, { id: "incident", Icon: BellRing, isOptional: true }, { id: "visitors", Icon: DoorOpen }],
    setup: ["contract", "structure", "staff", "residents"],
    faq: ["staff", "signup", "wristband", "family", "device", "price"],
  },
  nursingHome: {
    hero: "nursingDaily",
    day: [
      { id: "morning", Icon: Sunrise, where: ["mobile", "console"] },
      { id: "round", Icon: Pill, where: ["mobile"] },
      { id: "daily", Icon: ClipboardList, where: ["mobile", "console"] },
      { id: "visitor", Icon: DoorOpen, where: ["console"] },
      { id: "evening", Icon: Moon, where: ["mobile", "console"] },
    ],
    phones: ["staffUnit", "staffRound", "staffHandover"],
    shots: [
      { id: "visitors", shot: "nursingVisitors" }, { id: "assessments", shot: "nursingAssessments", isOptional: true },
      { id: "roster", shot: "nursingRoster" }, { id: "beds", shot: "nursingBeds" },
    ],
    extras: [{ id: "mar", Icon: Pill }, { id: "handover", Icon: MessageSquareText }, { id: "incidents", Icon: TriangleAlert }],
    family: [{ id: "visitors", Icon: DoorOpen }, { id: "summary", Icon: MessageSquareText, isOptional: true }, { id: "incident", Icon: BellRing, isOptional: true }],
    setup: ["contract", "structure", "staff", "residents"],
    faq: ["staff", "signup", "forms", "family", "device", "price"],
  },
};
