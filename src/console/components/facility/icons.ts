import { BedDouble, BookLock, Building2, CalendarClock, ClipboardList, Contact, DoorOpen, HeartHandshake, ListChecks, NotebookPen, ScanQrCode, ShieldAlert, TableProperties, Timer, UserCog, type LucideIcon } from "lucide-react";
import type { FacilityPageId } from "../../routes/facilityPaths";

/** The rail icon of a facility page (DESIGN-CARE-HOME §2.1); a page without one of its own shows the building. */
const ICONS: Partial<Record<FacilityPageId, LucideIcon>> = { board: Building2, residents: Contact, beds: BedDouble, roster: CalendarClock, duty: Timer, unitStaff: UserCog, meds: TableProperties, orders: ClipboardList, controlled: BookLock, handover: NotebookPen, wristbands: ScanQrCode, incidents: ShieldAlert, care: HeartHandshake, visitors: DoorOpen, medsPrint: TableProperties, assessmentForms: ListChecks };
export const facilityIcon = (id: FacilityPageId): LucideIcon => ICONS[id] ?? Building2;
